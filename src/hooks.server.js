
/**
 * SvelteKit server hooks - runs on server startup
 */

import { competitionHub } from '$lib/server/competition-hub.js';
import { scoreboardRegistry } from '$lib/server/scoreboard-registry.js';

const LEARNING_MODE = process.env.LEARNING_MODE === 'true';

// Force competition hub initialization (this triggers the constructor and learning mode banner)
const _ = competitionHub;

// Initialize scoreboard registry at startup to register all plugin event listeners
// This ensures OBS/mainScreen event listeners are active before any requests
scoreboardRegistry.initialize().then(() => {
  console.log('[Hooks] Scoreboard registry initialized - plugin event listeners active');
}).catch(err => {
  console.error('[Hooks] Failed to initialize scoreboard registry:', err.message);
});

// NOTE: WebSocket initialization is handled by:
// - Development: vite.config.js configureServer() plugin
// - Production: start-with-ws.js
// No WebSocket init needed here.

// Flags are kept across restarts for convenience
// The binary handler will overwrite any flags with the same name when new ones arrive

// Show ready banner immediately on module load (server startup)
console.log('');
console.log('═══════════════════════════════════════════════════════');
console.log('   OWLCMS Competition Tracker - Ready');
console.log('═══════════════════════════════════════════════════════');
console.log('');
console.log('WebSocket: ws://localhost:8096/ws');
console.log('');
console.log('Web interface: http://localhost:8096');
if (LEARNING_MODE) {
  console.log('Learning Mode: Capturing messages to samples/');
}
console.log('═══════════════════════════════════════════════════════');
// Crash detection and monitoring (silent - no startup log)
// Use globalThis to prevent duplicate listeners during Vite HMR
if (!globalThis.__hooksServerListenersAttached) {
  globalThis.__hooksServerListenersAttached = true;

  // Detect unhandled exceptions (crashes)
  process.on('uncaughtException', (error) => {
    // Ignore ECONNRESET from socket hangups (common with proxy/WebSocket disconnects)
    if (error && (error.code === 'ECONNRESET' || error.message === 'read ECONNRESET')) {
      console.warn('[Crash] Ignored ECONNRESET:', error.message);
      return;
    }
    console.error('');
    console.error('❌ ═══════════════════════════════════════════════════════');
    console.error('❌ UNCAUGHT EXCEPTION - SERVER CRASHING');
    console.error('❌ ═══════════════════════════════════════════════════════');
    console.error('[Crash] Error:', error.message);
    console.error('[Crash] Stack:', error.stack);
    console.error('[Crash] Time:', new Date().toISOString());
    console.error('❌ ═══════════════════════════════════════════════════════');
    console.error('');
    // Process will exit after this
    process.exit(1);
  });

  // Detect unhandled promise rejections (potential deadlocks or async errors)
  process.on('unhandledRejection', (reason, promise) => {
    console.error('');
    console.error('⚠️  ═══════════════════════════════════════════════════════');
    console.error('⚠️  UNHANDLED PROMISE REJECTION');
    console.error('⚠️  ═══════════════════════════════════════════════════════');
    console.error('[Rejection] Reason:', reason);
    console.error('[Rejection] Promise:', promise);
    console.error('[Rejection] Time:', new Date().toISOString());
    console.error('⚠️  ═══════════════════════════════════════════════════════');
    console.error('');
    // Don't exit - this might be recoverable
  });

  // Detect process warnings (memory leaks, resource issues)
  process.on('warning', (warning) => {
    console.warn('');
    console.warn('⚠️  PROCESS WARNING');
    console.warn('[Warning]', warning.name, ':', warning.message);
    if (warning.stack) console.warn('[Stack]', warning.stack);
    console.warn('');
  });

  // Monitor memory usage
  setInterval(() => {
    const memUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    const heapTotalMB = Math.round(memUsage.heapTotal / 1024 / 1024);
    const rssOMB = Math.round(memUsage.rss / 1024 / 1024);
    
    // Log if memory is high (>800MB RSS)
    if (rssOMB > 800) {
      console.warn(`[Memory] ⚠️  HIGH: RSS ${rssOMB}MB, Heap ${heapUsedMB}MB/${heapTotalMB}MB`);
    }
    // Log normally if memory is elevated (500-800MB RSS)
    else if (rssOMB > 500) {
      console.log(`[Memory] RSS ${rssOMB}MB, Heap ${heapUsedMB}MB/${heapTotalMB}MB`);
    }
  }, 120000); // Every 120 seconds
}

// Track if we've shown first request message
let hasShownFirstRequest = false;

export async function handle({ event, resolve }) {
  if (!hasShownFirstRequest) {
    hasShownFirstRequest = true;
    console.log('[Server] Ready to process HTTP requests');
    console.log('');
  }

  // Serve /local directory files (flags, pictures, styles) in production
  // Dev mode uses Vite middleware, production uses this hook
  if (event.url.pathname.startsWith('/local/')) {
    const fs = await import('fs');
    const path = await import('path');
    
    // Decode URL-encoded path (e.g., "AK%20Bj%C3%B8rgvin.png" → "AK Bjørgvin.png")
    const decodedPath = decodeURIComponent(event.url.pathname.slice(7)); // Remove '/local/' prefix
    const filePath = path.join(process.cwd(), 'local', decodedPath);
    
    // Security: prevent directory traversal
    const resolvedPath = path.resolve(filePath);
    const resolvedDir = path.resolve(path.join(process.cwd(), 'local'));
    if (!resolvedPath.startsWith(resolvedDir)) {
      return new Response('Forbidden', { status: 403 });
    }
    
    // Try to serve the file
    try {
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const fileBuffer = fs.readFileSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes = {
          '.html': 'text/html; charset=utf-8',
          '.htm': 'text/html; charset=utf-8',
          '.svg': 'image/svg+xml',
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.gif': 'image/gif',
          '.webp': 'image/webp',
          '.css': 'text/css',
          '.js': 'application/javascript'
        };
        const contentType = mimeTypes[ext] || 'application/octet-stream';
        
        return new Response(fileBuffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=3600'
          }
        });
      }
    } catch (error) {
      // Fall through to 404
    }
    
    return new Response('Not Found', { status: 404 });
  }
  
  return resolve(event);
}
