/**
 * OWLCMS Reverse Proxy
 * 
 * Proxies requests to OWLCMS server, enabling:
 * - Vaadin pages to be embedded in iframes
 * - Vaadin PUSH (WebSocket) to work through the proxy
 * - Stripping of iframe-blocking headers
 * 
 * Usage:
 * - Dev: attachProxyToViteServer(server)
 * - Prod: app.use('/proxy', getProxyMiddleware())
 */

import fs from 'fs';
import path from 'path';
import { createProxyMiddleware } from 'http-proxy-middleware';

// Default OWLCMS target - can be overridden via environment variable
const DEFAULT_OWLCMS_URL = 'http://localhost:8080';
const TARGET_STATE_KEY = '__owlcmsTrackerTarget';
const configuredOwlcmsUrl = process.env.OWLCMS_URL?.trim() || '';

if (!globalThis[TARGET_STATE_KEY]) {
  globalThis[TARGET_STATE_KEY] = configuredOwlcmsUrl || DEFAULT_OWLCMS_URL;
}

// Store proxy instance for WebSocket upgrade handling
let proxyInstance = null;


/**
 * Get the OWLCMS target URL from environment or default
 */
export function getOwlcmsTarget() {
  return globalThis[TARGET_STATE_KEY] || DEFAULT_OWLCMS_URL;
}

/**
 * Update the OWLCMS target URL at runtime
 * @param {string} target - New OWLCMS base URL (e.g., http://192.168.1.42:8080)
 */
export function setOwlcmsTarget(target) {
  const normalizedTarget = normalizeHttpOrigin(target);
  if (!normalizedTarget) return false;
  globalThis[TARGET_STATE_KEY] = normalizedTarget;
  if (proxyInstance?.options) {
    proxyInstance.options.target = normalizedTarget;
  }
  console.log(`[OWLCMS Proxy] Updated target to ${normalizedTarget}`);
  return true;
}

function normalizeHttpOrigin(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.origin;
  } catch {
    return '';
  }
}

function formatRemoteHost(remoteAddress) {
  let host = String(remoteAddress || '').trim();
  if (host.startsWith('[') && host.endsWith(']')) {
    host = host.slice(1, -1);
  }
  if (host.startsWith('::ffff:')) {
    const mappedHost = host.slice(7);
    if (mappedHost.includes('.')) return mappedHost;
  }
  return host.includes(':') ? `[${host}]` : host;
}

/**
 * Build the OWLCMS HTTP origin from an authenticated WebSocket peer.
 * The peer address is intentionally not accepted from an untrusted header.
 */
export function buildOwlcmsOrigin({ remoteAddress, scheme, port } = {}) {
  const protocol = String(scheme || '').toLowerCase();
  const parsedPort = Number(port);
  const host = formatRemoteHost(remoteAddress);

  if (protocol !== 'http' && protocol !== 'https') return '';
  if (!host || host === 'unknown remote') return '';
  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) return '';

  return normalizeHttpOrigin(`${protocol}://${host}:${parsedPort}`);
}

/**
 * Update the proxy target from OWLCMS connection information unless the
 * deployment has explicitly configured OWLCMS_URL.
 */
export function updateOwlcmsTargetFromConnection(serverInfo = {}) {
  if (configuredOwlcmsUrl) return false;

  const target = buildOwlcmsOrigin(serverInfo);
  if (!target) {
    console.warn('[OWLCMS Proxy] Ignoring invalid server information from OWLCMS');
    return false;
  }

  return setOwlcmsTarget(target);
}

export function isProxyPath(url = '') {
  return url === '/proxy' || url.startsWith('/proxy/') || url.startsWith('/proxy?');
}

export function isLocalPath(url = '') {
  return url.startsWith('/local/');
}

export function isProxyReferer(referer = '') {
  const raw = String(referer || '').trim();
  if (!raw) return false;
  try {
    return isProxyPath(new URL(raw).pathname);
  } catch {
    return isProxyPath(raw);
  }
}

export function rewriteProxyPath(reqPath = '/') {
  const stripped = String(reqPath || '/').replace(/^\/proxy(?=\/|\?|$)/, '');
  if (!stripped || stripped.startsWith('?')) {
    return `/${stripped}`;
  }
  return stripped.startsWith('/') ? stripped : `/${stripped}`;
}

export function rewriteLocalProxyPath(reqPath = '/') {
  const raw = String(reqPath || '/');
  if (raw === '/local' || raw.startsWith('/local/') || raw.startsWith('/local?')) {
    return raw;
  }
  return `/local${raw.startsWith('/') ? '' : '/'}${raw}`;
}

/**
 * Decide how Tracker should handle a /local/* request:
 * - 'forbidden': path traversal or invalid encoding
 * - 'proxy': the Referer is a /proxy page. OWLCMS versions that predate base-relative
 *   asset URLs request /local/sounds and /local/fonts from outside /proxy.
 * - 'local': serve from Tracker's local/ dir
 * - 'not_found': not in Tracker's local/ dir
 */
export function resolveLocalAssetAction(reqUrl, referer, localDir) {
  const pathname = String(reqUrl || '/').split('?')[0];
  const relativePath = pathname.startsWith('/local/')
    ? pathname.slice('/local/'.length)
    : pathname.replace(/^\/+/, '');

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(relativePath);
  } catch {
    return { action: 'forbidden', filePath: null };
  }

  const resolvedDir = path.resolve(localDir);
  const resolvedPath = path.resolve(resolvedDir, decodedPath);
  if (resolvedPath !== resolvedDir && !resolvedPath.startsWith(resolvedDir + path.sep)) {
    return { action: 'forbidden', filePath: null };
  }

  if (isProxyReferer(referer)) {
    return { action: 'proxy', filePath: null };
  }
  if (resolvedPath !== resolvedDir && fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile()) {
    return { action: 'local', filePath: resolvedPath };
  }
  return { action: 'not_found', filePath: null };
}

/**
 * Create a proxy middleware forwarding /local/* requests made by proxied OWLCMS pages
 * to the feeding OWLCMS server.
 */
export function createOwlcmsLocalProxyMiddleware(options = {}) {
  const defaultTarget = options.target || getOwlcmsTarget();
  return createProxyMiddleware({
    target: defaultTarget,
    changeOrigin: true,
    ws: false,
    pathRewrite: rewriteLocalProxyPath,
    router: () => options.target || getOwlcmsTarget(),
    on: {
      error: (err, req, res) => {
        console.error(`[OWLCMS Proxy] Error proxying local asset ${req?.url || ''}:`, err.message);
        if (res && typeof res.writeHead === 'function') {
          if (!res.headersSent) {
            res.writeHead(502, { 'Content-Type': 'text/plain' });
          }
          res.end('Proxy error: Could not connect to OWLCMS');
        }
      }
    }
  });
}

export function rewriteProxyRedirectLocation(location, targetOrigin) {
  const raw = String(location || '').trim();
  if (!raw) return raw;
  if (isProxyPath(raw)) return raw;
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return `/proxy${raw}`;
  }
  try {
    const parsedLocation = new URL(raw);
    const parsedTarget = new URL(String(targetOrigin || '').trim());
    if (parsedLocation.origin === parsedTarget.origin) {
      return `/proxy${parsedLocation.pathname}${parsedLocation.search}${parsedLocation.hash}`;
    }
  } catch {
    // Leave non-HTTP or unparseable Location headers unchanged.
  }
  return raw;
}

/**
 * Create the proxy middleware for OWLCMS
 * @param {Object} options - Configuration options
 * @param {string} options.target - OWLCMS server URL (default: from env or localhost:8080)
 * @returns {Function} Express/Connect middleware
 */
export function createOwlcmsProxyMiddleware(options = {}) {
  const defaultTarget = options.target || getOwlcmsTarget();
  
  console.log(`[OWLCMS Proxy] Creating proxy with default target ${defaultTarget}`);
  
  proxyInstance = createProxyMiddleware({
    target: defaultTarget,
    changeOrigin: true,
    // Keep ws: false so http-proxy-middleware v3 does not auto-attach an unfiltered
    // server 'upgrade' listener that hijacks /ws (OWLCMS) and Vite HMR sockets.
    // /proxy WebSocket upgrades are forwarded explicitly via attachProxyUpgradeHandler().
    ws: false,
    
    // Remove /proxy prefix when forwarding to OWLCMS
    pathRewrite: rewriteProxyPath,
    
    // Dynamically set target based on _target query parameter
    // Plugins provide their target via: /proxy/path?_target=http://server:port
    router: (req) => {
      const fallbackTarget = options.target || getOwlcmsTarget();
      try {
        const url = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
        
        // Plugin provides explicit target via _target query param
        const explicitTarget = url.searchParams.get('_target');
        if (explicitTarget) {
          // Remove _target before forwarding to OWLCMS
          url.searchParams.delete('_target');
          req.url = url.pathname + url.search;
          
          // Only log page requests, not assets
          const isAsset = req.url.includes('/VAADIN/') || req.url.includes('/icons/') || 
                          req.url.includes('/local/') || req.url.includes('v-r=uidl');
          if (!isAsset) {
            console.log(`[OWLCMS Proxy] ${req.url} → ${explicitTarget}`);
          }
          return explicitTarget;
        }
        
        // Fallback to current OWLCMS target
        const isAsset = (req.url || '').includes('/VAADIN/') || (req.url || '').includes('/icons/') ||
                        (req.url || '').includes('/local/') || (req.url || '').includes('v-r=uidl');
        if (!isAsset) {
          console.log(`[OWLCMS Proxy] ${req.url} → ${fallbackTarget} (default)`);
        }
        
        return fallbackTarget;
      } catch (error) {
        console.error(`[OWLCMS Proxy] Router error:`, error);
        return fallbackTarget;
      }
    },
    
    // http-proxy-middleware v3 registers proxy lifecycle hooks under `on`
    on: {
      // Strip headers that prevent iframe embedding and keep redirects under /proxy
      proxyRes: (proxyRes) => {
        delete proxyRes.headers['x-frame-options'];
        delete proxyRes.headers['content-security-policy'];
        delete proxyRes.headers['content-security-policy-report-only'];
        if (typeof proxyRes.headers.location === 'string') {
          proxyRes.headers.location = rewriteProxyRedirectLocation(
            proxyRes.headers.location,
            options.target || getOwlcmsTarget()
          );
        }
      },

      // Log proxy errors for both HTTP responses and WebSocket sockets
      error: (err, req, res) => {
        console.error(`[OWLCMS Proxy] Error proxying ${req?.url || ''}:`, err.message);
        if (res && typeof res.writeHead === 'function') {
          if (!res.headersSent) {
            res.writeHead(502, { 'Content-Type': 'text/plain' });
          }
          res.end('Proxy error: Could not connect to OWLCMS');
        } else if (res && typeof res.destroy === 'function') {
          res.destroy();
        }
      }
    }
  });
  
  return proxyInstance;
}

/**
 * Attach a scoped WebSocket upgrade listener for /proxy paths only.
 * Leaves /ws (OWLCMS) and Vite HMR upgrades untouched.
 */
export function attachProxyUpgradeHandler(httpServer, proxyMiddleware) {
  if (!httpServer || !proxyMiddleware || httpServer.__owlcmsProxyUpgradeAttached) {
    return;
  }
  httpServer.__owlcmsProxyUpgradeAttached = true;

  httpServer.prependListener('upgrade', (request, socket, head) => {
    const url = request.url || '';
    if (!isProxyPath(url)) {
      return;
    }

    request._proxyHandled = true;
    if (url.includes('X-Atmosphere-tracking-id=0')) {
      console.log('[OWLCMS Proxy] WebSocket upgrade for Vaadin PUSH');
    }
    proxyMiddleware.upgrade(request, socket, head);
  });

  console.log('[OWLCMS Proxy] WebSocket upgrade handler attached');
}

/**
 * Attach proxy to a Vite dev server
 * @param {Object} server - Vite server instance
 */
export function attachProxyToViteServer(server) {
  const proxyMiddleware = createOwlcmsProxyMiddleware();
  
  // Attach HTTP middleware
  server.middlewares.use('/proxy', proxyMiddleware);
  
  // Handle WebSocket upgrades for /proxy paths only
  attachProxyUpgradeHandler(server.httpServer, proxyMiddleware);
  
  console.log('[OWLCMS Proxy] Attached to Vite dev server at /proxy');
}

/**
 * Get proxy middleware for production HTTP server
 * For use with start-with-ws.js
 */
export function getProxyMiddleware() {
  return createOwlcmsProxyMiddleware();
}

