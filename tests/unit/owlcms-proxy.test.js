import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import net from 'node:net';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import {
	createOwlcmsProxyMiddleware,
	isAllowedOwlcmsProxyPath,
	isAllowedProxyRequest,
	isProxyPath,
	isProxyReferer,
	createOwlcmsLocalProxyMiddleware,
	resolveLocalAssetAction,
	rewriteLocalProxyPath,
	rewriteProxyPath,
	rewriteProxyRedirectLocation,
	setOwlcmsTarget,
	getOwlcmsTarget,
	resolveOwlcmsTarget,
	updateOwlcmsTargetFromConnection,
	clearOwlcmsTargetFromDisconnection
} from '../../src/lib/server/owlcms-proxy.js';
import { normalizeScoreboardUrl } from '../../src/lib/celebrations-scoreboard-url.js';

const req = (headers, url = '/proxy/displays/resultsSimple?fop=A') => ({ url, headers });

describe('OWLCMS connection target', () => {
	it('resolves authenticated connection addresses, including IPv6', () => {
		expect(resolveOwlcmsTarget({ remoteAddress: '::ffff:192.0.2.10', port: 8081, scheme: 'http' }))
			.toBe('http://192.0.2.10:8081');
		expect(resolveOwlcmsTarget({ remoteAddress: '2001:db8::10', port: 8443, scheme: 'https' }))
			.toBe('https://[2001:db8::10]:8443');
	});

	it('updates the target when OWLCMS_URL is absent', () => {
		const savedTarget = getOwlcmsTarget();
		try {
			setOwlcmsTarget(null);
			expect(updateOwlcmsTargetFromConnection({ remoteAddress: '::ffff:127.0.0.1', port: 8082 }))
				.toBe('http://127.0.0.1:8082');
			expect(getOwlcmsTarget()).toBe('http://127.0.0.1:8082');
		} finally {
			setOwlcmsTarget(savedTarget);
		}
	});

	it('clears a discovered target when OWLCMS disconnects', () => {
		const savedTarget = getOwlcmsTarget();
		try {
			setOwlcmsTarget(null);
			updateOwlcmsTargetFromConnection({ remoteAddress: '127.0.0.1', port: 8082 });
			expect(getOwlcmsTarget()).toBe('http://127.0.0.1:8082');
			expect(clearOwlcmsTargetFromDisconnection()).toBeNull();
			expect(getOwlcmsTarget()).toBeNull();
		} finally {
			setOwlcmsTarget(savedTarget);
		}
	});
});

function listen(server) {
	return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}

function get(port, path, headers = {}) {
	return new Promise((resolve, reject) => {
		http
			.get({ host: '127.0.0.1', port, path, headers }, (res) => {
				let body = '';
				res.on('data', (chunk) => (body += chunk));
				res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
			})
			.on('error', reject);
	});
}

describe('isAllowedOwlcmsProxyPath', () => {
	it('allows display pages, displaylogin, and Vaadin runtime assets', () => {
		for (const url of [
			'/proxy/displays/resultsSimple?fop=A',
			'/proxy/displays/publicScoreboard?fop=A&token=abc',
			'/displays/attemptBoard?fop=A',
			'/proxy/displaylogin',
			'/proxy/VAADIN/build/indexhtml.js',
			'/proxy/lumo/lumo.css',
			'/proxy/styles.css',
			'/proxy/icons/owlcms.ico',
			'/proxy/local/logos/owlcms-logo.svg',
			'/proxy/?v-r=init&location=displays%2FresultsSimple%3Ffop%3DA',
			'/proxy/?v-r=init&location=displaylogin',
			'/proxy/?v-r=uidl&v-uiId=0',
			'/proxy/?v-r=heartbeat&v-uiId=0',
			'/proxy/?v-r=push&v-uiId=0'
		]) {
			expect(isAllowedOwlcmsProxyPath(url), url).toBe(true);
		}
	});

	it('refuses officials/admin routes, root HTML, and path traversal', () => {
		for (const url of [
			'/proxy',
			'/proxy/',
			'/proxy/home',
			'/proxy/login',
			'/proxy/lifting/announcer',
			'/proxy/admin',
			'/proxy/preparation/config',
			'/proxy/displays/../../lifting/announcer',
			'/proxy/displays/%2e%2e/%2e%2e/admin',
			'/proxy/?v-r=init&location=lifting%2Fannouncer',
			'/proxy/?v-r=init&location=',
			'/proxy/?v-r=init'
		]) {
			expect(isAllowedOwlcmsProxyPath(url), url).toBe(false);
		}
	});

	it('restricts WebSocket upgrades to Vaadin push endpoints', () => {
		expect(isAllowedOwlcmsProxyPath('/proxy/VAADIN/push?v-r=push&v-uiId=0', { upgrade: true })).toBe(true);
		expect(isAllowedOwlcmsProxyPath('/proxy/?v-r=push&v-uiId=0', { upgrade: true })).toBe(true);
		expect(isAllowedOwlcmsProxyPath('/proxy/mqtt', { upgrade: true })).toBe(false);
		expect(isAllowedOwlcmsProxyPath('/proxy/displays/resultsSimple', { upgrade: true })).toBe(false);
	});
});

describe('isAllowedProxyRequest (HTTP)', () => {
	const cases = [
		['same-origin iframe to display', { 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'iframe' }, '/proxy/displays/resultsSimple', true],
		['same-origin script', { 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'script' }, '/proxy/VAADIN/build/app.js', true],
		['same-origin empty (UIDL fetch/XHR)', { 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'empty' }, '/proxy/?v-r=uidl&v-uiId=0', true],
		['top-level document (vMix / address bar) to display', { 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' }, '/proxy/displays/resultsSimple?fop=A', true],
		['same-origin document to display', { 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'document' }, '/proxy/displays/resultsSimple?fop=A', true],
		['headerless client (older CEF / vMix) to display', {}, '/proxy/displays/resultsSimple?fop=A', true],
		['same-origin iframe to non-display route', { 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'iframe' }, '/proxy/lifting/announcer', false],
		['address bar to non-display route', { 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' }, '/proxy/lifting/announcer', false],
		['cross-site iframe', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'iframe' }, '/proxy/displays/resultsSimple', false],
		['same-site iframe (different port/host)', { 'sec-fetch-site': 'same-site', 'sec-fetch-dest': 'iframe' }, '/proxy/displays/resultsSimple', false],
		['cross-site document link', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'document' }, '/proxy/displays/resultsSimple', false]
	];
	for (const [name, headers, url, expected] of cases) {
		it(`${expected ? 'accepts' : 'refuses'} ${name}`, () => {
			expect(isAllowedProxyRequest(req(headers, url))).toBe(expected);
		});
	}
});

describe('isAllowedProxyRequest (WebSocket upgrade)', () => {
	const upgrade = { upgrade: true };
	const pushUrl = '/proxy/VAADIN/push?v-r=push&v-uiId=0';
	it('accepts same-origin', () => {
		expect(isAllowedProxyRequest(req({ 'sec-fetch-site': 'same-origin' }, pushUrl), upgrade)).toBe(true);
	});
	it('refuses non-Vaadin upgrade paths even on same-origin', () => {
		expect(isAllowedProxyRequest(req({ 'sec-fetch-site': 'same-origin' }, '/proxy/mqtt'), upgrade)).toBe(false);
	});
	it('refuses cross-site even when Origin matches Host', () => {
		const headers = { 'sec-fetch-site': 'cross-site', origin: 'http://tracker.test', host: 'tracker.test' };
		expect(isAllowedProxyRequest(req(headers, pushUrl), upgrade)).toBe(false);
	});
	it('refuses none and same-site', () => {
		expect(isAllowedProxyRequest(req({ 'sec-fetch-site': 'none' }, pushUrl), upgrade)).toBe(false);
		expect(isAllowedProxyRequest(req({ 'sec-fetch-site': 'same-site' }, pushUrl), upgrade)).toBe(false);
	});
	it('without Sec-Fetch-Site, accepts Origin host equal to Host', () => {
		const headers = { origin: 'https://tracker.test:8096', host: 'tracker.test:8096' };
		expect(isAllowedProxyRequest(req(headers, pushUrl), upgrade)).toBe(true);
	});
	it('without Sec-Fetch-Site, refuses another Origin', () => {
		const headers = { origin: 'https://evil.test', host: 'tracker.test' };
		expect(isAllowedProxyRequest(req(headers, pushUrl), upgrade)).toBe(false);
	});
	it('without Sec-Fetch-Site, uses x-forwarded-host when present', () => {
		const headers = { origin: 'https://tracker.fly.dev', host: 'internal:8096', 'x-forwarded-host': 'tracker.fly.dev' };
		expect(isAllowedProxyRequest(req(headers, pushUrl), upgrade)).toBe(true);
	});
	it('refuses a missing or malformed Origin', () => {
		expect(isAllowedProxyRequest(req({ host: 'tracker.test' }, pushUrl), upgrade)).toBe(false);
		expect(isAllowedProxyRequest(req({ origin: 'not a url', host: 'tracker.test' }, pushUrl), upgrade)).toBe(false);
		expect(isAllowedProxyRequest(req({}, pushUrl), upgrade)).toBe(false);
	});
});

describe('proxy behaviour', () => {
	let owlcms, other, tracker, wss;
	let owlcmsPort, otherPort, trackerPort;
	let otherHits = 0;
	const sameOrigin = { 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'iframe' };
	const savedTarget = getOwlcmsTarget();

	beforeAll(async () => {
		owlcms = http.createServer((request, response) => {
			response.setHeader('X-Frame-Options', 'SAMEORIGIN');
			response.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
			response.setHeader('Content-Type', 'text/plain');
			response.end(`owlcms:${request.url}`);
		});
		wss = new WebSocketServer({ server: owlcms });
		wss.on('connection', (socket) => socket.send('hello from owlcms'));
		other = http.createServer((request, response) => {
			otherHits++;
			response.end('other');
		});
		owlcmsPort = await listen(owlcms);
		otherPort = await listen(other);

		setOwlcmsTarget(`http://127.0.0.1:${owlcmsPort}`);
		const proxy = createOwlcmsProxyMiddleware();
		tracker = http.createServer((request, response) => {
			if (request.url.startsWith('/proxy')) {
				return proxy(request, response, () => {
					response.statusCode = 404;
					response.end('tracker');
				});
			}
			response.end('tracker');
		});
		tracker.on('upgrade', (request, socket, head) => {
			if (request.url.startsWith('/proxy')) proxy.upgrade(request, socket, head);
		});
		trackerPort = await listen(tracker);
	});

	afterAll(async () => {
		setOwlcmsTarget(savedTarget);
		wss.close();
		for (const server of [tracker, owlcms, other]) {
			server.closeAllConnections?.();
			await new Promise((resolve) => server.close(resolve));
		}
	});

	it('forwards to the configured target and strips the /proxy prefix', async () => {
		const response = await get(trackerPort, '/proxy/displays/scoreboard?fop=A', sameOrigin);
		expect(response.status).toBe(200);
		expect(response.body).toBe('owlcms:/displays/scoreboard?fop=A');
	});

	it('allows direct top-level display requests (vMix / browser tab)', async () => {
		const response = await get(
			trackerPort,
			'/proxy/displays/resultsSimple?fop=A&token=abc',
			{ 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' }
		);
		expect(response.status).toBe(200);
		expect(response.body).toBe('owlcms:/displays/resultsSimple?fop=A&token=abc');
	});

	it('ignores _target and never contacts another address', async () => {
		const path = `/proxy/displays/resultsSimple?_target=http://127.0.0.1:${otherPort}`;
		const response = await get(trackerPort, path, sameOrigin);
		expect(response.status).toBe(200);
		expect(response.body).toContain('owlcms:/displays/resultsSimple');
		expect(response.body).not.toBe('other');
		expect(otherHits).toBe(0);
	});

	it('passes OWLCMS X-Frame-Options and CSP through unchanged', async () => {
		const response = await get(trackerPort, '/proxy/displays/resultsSimple', sameOrigin);
		expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
		expect(response.headers['content-security-policy']).toBe("frame-ancestors 'self'");
	});

	it('refuses non-display routes and cross-site requests with 403', async () => {
		for (const [path, headers] of [
			['/proxy/lifting/announcer', {}],
			['/proxy/lifting/announcer', { 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' }],
			['/proxy/lifting/announcer', sameOrigin],
			['/proxy/admin', sameOrigin],
			['/proxy/displays/resultsSimple', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'iframe' }],
			['/proxy/displays/resultsSimple', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'document' }]
		]) {
			const response = await get(trackerPort, path, headers);
			expect(response.status).toBe(403);
			expect(response.body).toBe('Forbidden');
		}
	});

	it('proxies a same-origin WebSocket upgrade for Vaadin push', async () => {
		const message = await new Promise((resolve, reject) => {
			const socket = new WebSocket(`ws://127.0.0.1:${trackerPort}/proxy/VAADIN/push?v-r=push`, {
				headers: { 'sec-fetch-site': 'same-origin' }
			});
			socket.on('message', (data) => {
				resolve(data.toString());
				socket.close();
			});
			socket.on('error', reject);
		});
		expect(message).toBe('hello from owlcms');
	});

	it('proxies a WebSocket upgrade with a matching Origin when Sec-Fetch-Site is absent', async () => {
		const message = await new Promise((resolve, reject) => {
			const socket = new WebSocket(`ws://127.0.0.1:${trackerPort}/proxy/VAADIN/push?v-r=push`, {
				headers: { origin: `http://127.0.0.1:${trackerPort}` }
			});
			socket.on('message', (data) => {
				resolve(data.toString());
				socket.close();
			});
			socket.on('error', reject);
		});
		expect(message).toBe('hello from owlcms');
	});

	it('refuses WebSocket upgrades from another origin or without headers with 403', async () => {
		for (const headers of [{ origin: 'http://evil.test' }, { 'sec-fetch-site': 'cross-site' }, {}]) {
			const status = await new Promise((resolve, reject) => {
				const socket = new WebSocket(`ws://127.0.0.1:${trackerPort}/proxy/VAADIN/push?v-r=push`, { headers });
				socket.on('unexpected-response', (_request, response) => resolve(response.statusCode));
				socket.on('open', () => reject(new Error('upgrade should have been refused')));
				socket.on('error', () => {});
			});
			expect(status).toBe(403);
		}
	});

	it('does not let the server auto-subscription bypass the gate', async () => {
		const raw = await new Promise((resolve) => {
			const socket = net.connect(trackerPort, '127.0.0.1', () => {
				socket.write(
					'GET /proxy/VAADIN/push?v-r=push HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n' +
						'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n'
				);
			});
			let data = '';
			socket.on('data', (chunk) => (data += chunk));
			socket.on('close', () => resolve(data));
		});
		expect(raw.startsWith('HTTP/1.1 403')).toBe(true);
	});
});

describe('proxy target availability', () => {
	const savedTarget = getOwlcmsTarget();

	afterAll(() => {
		setOwlcmsTarget(savedTarget);
	});

	it('returns 503 with Retry-After before an OWLCMS target is available', async () => {
		setOwlcmsTarget(null);
		const proxy = createOwlcmsProxyMiddleware();
		const server = http.createServer((request, response) => {
			proxy(request, response);
		});
		const port = await listen(server);

		try {
			const response = await get(port, '/proxy/displays/resultsSimple?fop=A');
			expect(response.status).toBe(503);
			expect(response.headers['retry-after']).toBe('5');
			expect(response.body).toBe('OWLCMS proxy target unavailable; try again later');
		} finally {
			server.closeAllConnections?.();
			await new Promise((resolve) => server.close(resolve));
		}
	});

	it('uses an explicitly configured target without a discovered connection', async () => {
		setOwlcmsTarget(null);
		const owlcms = http.createServer((request, response) => {
			response.end(`configured:${request.url}`);
		});
		const owlcmsPort = await listen(owlcms);
		const proxy = createOwlcmsProxyMiddleware({ target: `http://127.0.0.1:${owlcmsPort}` });
		const tracker = http.createServer((request, response) => {
			proxy(request, response);
		});
		const trackerPort = await listen(tracker);

		try {
			const response = await get(trackerPort, '/proxy/displays/resultsSimple?fop=A');
			expect(response.status).toBe(200);
			expect(response.body).toBe('configured:/displays/resultsSimple?fop=A');
		} finally {
			for (const server of [tracker, owlcms]) {
				server.closeAllConnections?.();
				await new Promise((resolve) => server.close(resolve));
			}
		}
	});

	it('returns 503 for legacy local assets before an OWLCMS target is available', async () => {
		setOwlcmsTarget(null);
		const proxy = createOwlcmsLocalProxyMiddleware();
		const server = http.createServer((request, response) => {
			proxy(request, response);
		});
		const port = await listen(server);

		try {
			const response = await get(port, '/local/sounds/initialWarning.mp3');
			expect(response.status).toBe(503);
			expect(response.headers['retry-after']).toBe('5');
		} finally {
			server.closeAllConnections?.();
			await new Promise((resolve) => server.close(resolve));
		}
	});
});

describe('proxy path helpers and /local Referer routing', () => {
	it('matches and rewrites /proxy paths and redirect locations', () => {
		expect(isProxyPath('/proxy')).toBe(true);
		expect(isProxyPath('/proxy/displays/resultsSimple')).toBe(true);
		expect(isProxyPath('/proxy?v-r=push')).toBe(true);
		expect(isProxyPath('/proxyfoo')).toBe(false);
		expect(isProxyPath('/ws')).toBe(false);

		expect(rewriteProxyPath('/proxy/displays/resultsSimple?fop=A')).toBe('/displays/resultsSimple?fop=A');
		expect(rewriteProxyPath('/proxy?v-r=push')).toBe('/?v-r=push');
		expect(rewriteProxyPath('/displays/resultsSimple')).toBe('/displays/resultsSimple');

		expect(rewriteProxyRedirectLocation('/displays/resultsSimple', 'http://127.0.0.1:8080'))
			.toBe('/proxy/displays/resultsSimple');
		expect(rewriteProxyRedirectLocation('http://127.0.0.1:8080/displays/resultsSimple?fop=A', 'http://127.0.0.1:8080'))
			.toBe('/proxy/displays/resultsSimple?fop=A');
		expect(rewriteProxyRedirectLocation('/proxy/displays/resultsSimple', 'http://127.0.0.1:8080'))
			.toBe('/proxy/displays/resultsSimple');
	});

	it('sends /local/* requests to OWLCMS only when the Referer is a /proxy page', async () => {
		const localDir = await mkdtemp(join(tmpdir(), 'tracker-local-'));
		await writeFile(join(localDir, 'logo.svg'), '<svg/>');
		const proxyPage = 'http://localhost:8096/proxy/displays/resultsSimple?fop=A';
		const trackerPage = 'http://localhost:8096/lifting-order?fop=A';

		try {
			expect(isProxyReferer(proxyPage)).toBe(true);
			expect(isProxyReferer(trackerPage)).toBe(false);
			expect(rewriteLocalProxyPath('/sounds/initialWarning.mp3')).toBe('/local/sounds/initialWarning.mp3');
			expect(rewriteLocalProxyPath('/local/fonts/BigTitle.woff2?v=1')).toBe('/local/fonts/BigTitle.woff2?v=1');

			expect(resolveLocalAssetAction('/local/logo.svg', trackerPage, localDir).action).toBe('local');
			expect(resolveLocalAssetAction('/local/logo.svg', proxyPage, localDir).action).toBe('proxy');
			expect(resolveLocalAssetAction('/sounds/initialWarning.mp3', proxyPage, localDir).action).toBe('proxy');
			expect(resolveLocalAssetAction('/sounds/initialWarning.mp3', trackerPage, localDir).action).toBe('not_found');
			expect(resolveLocalAssetAction('/sounds/initialWarning.mp3', '', localDir).action).toBe('not_found');
			expect(resolveLocalAssetAction('/local/../../etc/passwd', proxyPage, localDir).action).toBe('forbidden');

			// the pages of the user come after the files of the cache; what is under plugins/ is never served
			const pages = join(localDir, 'plugins', 'pages');
			await mkdir(pages, { recursive: true });
			await writeFile(join(pages, 'screen.html'), '<p>screen</p>');
			await writeFile(join(localDir, 'plugins', 'config-override.json5'), '{}');
			const folders = [localDir, pages];
			expect(resolveLocalAssetAction('/local/screen.html', trackerPage, folders)).toEqual({ action: 'local', filePath: join(pages, 'screen.html') });
			expect(resolveLocalAssetAction('/local/logo.svg', trackerPage, folders).action).toBe('local');
			expect(resolveLocalAssetAction('/local/plugins/config-override.json5', trackerPage, folders).action).toBe('not_found');
			expect(resolveLocalAssetAction('/local/x/../plugins/config-override.json5', trackerPage, folders).action).toBe('not_found');
			expect(resolveLocalAssetAction('/local/../config-override.json5', trackerPage, folders).action).toBe('forbidden');
		} finally {
			await rm(localDir, { recursive: true, force: true });
		}
	});
});

describe('normalizeScoreboardUrl', () => {
	it('frames an OWLCMS path through the proxy', () => {
		expect(normalizeScoreboardUrl('/displays/scoreboard?fop=A&token=abc')).toBe(
			'/proxy/displays/scoreboard?fop=A&token=abc'
		);
	});
	it('accepts /proxy paths as-is', () => {
		expect(normalizeScoreboardUrl('/proxy/displays/scoreboard?fop=A')).toBe('/proxy/displays/scoreboard?fop=A');
	});
	it('does not treat /proxyfoo as a proxy path', () => {
		expect(normalizeScoreboardUrl('/proxyfoo')).toBe('/proxy/proxyfoo');
	});
	it('keeps accepting full http(s) URLs', () => {
		expect(normalizeScoreboardUrl('http://localhost:8081/displays/resultsSimple')).toBe(
			'http://localhost:8081/displays/resultsSimple'
		);
		expect(normalizeScoreboardUrl('https://owlcms.example/displays/x?fop=A')).toBe(
			'https://owlcms.example/displays/x?fop=A'
		);
	});
	it('refuses empty values, protocol-relative URLs, other schemes and garbage', () => {
		for (const value of ['', '   ', undefined, null, '//evil.test/x', 'javascript:alert(1)', 'ftp://x/y', 'displays/scoreboard']) {
			expect(normalizeScoreboardUrl(value)).toBe('');
		}
	});
});
