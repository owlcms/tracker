import { beforeEach, describe, expect, it, vi } from 'vitest';
import http from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const mocks = vi.hoisted(() => ({
	competitionHub: { getFopUpdate: vi.fn() },
	extractTimerAndDecisionState: vi.fn()
}));

vi.mock('$lib/server/competition-hub.js', () => ({
	competitionHub: mocks.competitionHub
}));

vi.mock('$lib/server/timer-decision-helpers.js', () => ({
	extractTimerAndDecisionState: mocks.extractTimerAndDecisionState
}));

import { getScoreboardData, resolveDecisionVideo } from '../helpers.data.js';
import { buildCelebrationsMediaUrls, resolveCelebrationScoreboardUrl, resolveCelebrationVideoUrl, resolveVisibleDecisionVideo } from '$lib/celebrations-video-urls.js';
import { registerCelebrationsMediaDirectory } from '$lib/server/celebrations-media.js';
import {
	buildOwlcmsOrigin,
	createOwlcmsProxyMiddleware,
	getOwlcmsTarget,
	isProxyPath,
	isProxyReferer,
	resolveLocalAssetAction,
	rewriteLocalProxyPath,
	rewriteProxyPath,
	rewriteProxyRedirectLocation,
	setOwlcmsTarget
} from '$lib/server/owlcms-proxy.js';
import { GET as getCelebrationsMedia } from '../../../routes/api/celebrations-media/[source]/[clip]/+server.js';

describe('celebrations decision videos', () => {
	beforeEach(() => {
		mocks.competitionHub.getFopUpdate.mockReset();
		mocks.extractTimerAndDecisionState.mockReset();
	});

	it('plays the good-lift video for a visible majority-good decision', () => {
		expect(resolveDecisionVideo(
			'decision',
			{ visible: true, type: 'FULL_DECISION', isSingleReferee: false, ref1: 'good', ref2: 'good', ref3: 'bad' }
		)).toBe('goodLift');
	});

	it('plays the no-lift video for a visible single-referee no-lift', () => {
		expect(resolveDecisionVideo(
			'decision',
			{ visible: true, type: 'FULL_DECISION', isSingleReferee: true, ref2: 'bad' }
		)).toBe('noLift');
	});

	it('does not trigger a clip before the decision is visible', () => {
		expect(resolveDecisionVideo(
			'decision',
			{ visible: true, type: 'DOWN_SIGNAL', isSingleReferee: false, ref1: null, ref2: null, ref3: null }
		)).toBeNull();
	});

	it('plays the new-record video for a visible full decision with a new record', () => {
		mocks.competitionHub.getFopUpdate.mockReturnValue({
			fopState: 'DECISION_VISIBLE',
			fullName: 'Lifter',
			attemptNumber: '3',
			liftTypeKey: 'Snatch',
			recordKind: 'new'
		});
		mocks.extractTimerAndDecisionState.mockReturnValue({
			displayMode: 'decision',
			decision: {
				visible: true,
				type: 'FULL_DECISION',
				recordKind: 'new',
				isSingleReferee: false,
				ref1: 'good',
				ref2: 'good',
				ref3: 'bad'
			}
		});

		const data = getScoreboardData('Platform_A', { videoNewRecordUrl: '/clips/record.mp4' });

		expect(data.decisionVideo).toBe('newRecord');
		expect(data.options.videoNewRecordUrl).toBe('/clips/record.mp4');
	});

	it('uses the local video directory before the separate video URLs', () => {
		const localMediaUrls = buildCelebrationsMediaUrls('test-source');
		const options = {
			videoGoodLiftUrl: 'https://media.example/good.mp4',
			videoNoLiftUrl: 'https://media.example/no-lift.mp4',
			videoNewRecordUrl: 'https://media.example/new-record.mp4'
		};

		expect(resolveCelebrationVideoUrl('goodLift', options, localMediaUrls)).toBe('/api/celebrations-media/test-source/good-lift');
		expect(resolveCelebrationVideoUrl('noLift', options, localMediaUrls)).toBe('/api/celebrations-media/test-source/no-lift');
		expect(resolveCelebrationVideoUrl('newRecord', options, localMediaUrls)).toBe('/api/celebrations-media/test-source/new-record');
		expect(resolveCelebrationVideoUrl('goodLift', options)).toBe('https://media.example/good.mp4');
	});

	it('routes OWLCMS scoreboard paths and matching origins through the Tracker proxy', () => {
		const target = 'http://192.168.1.42:8081';

		expect(resolveCelebrationScoreboardUrl('/displays/resultsSimple?fop=Platform_A', target))
			.toBe('/proxy/displays/resultsSimple?fop=Platform_A');
		expect(resolveCelebrationScoreboardUrl('displays/resultsSimple', target))
			.toBe('/proxy/displays/resultsSimple');
		expect(resolveCelebrationScoreboardUrl('/proxy/displays/resultsSimple', target))
			.toBe('/proxy/displays/resultsSimple');
		expect(resolveCelebrationScoreboardUrl('http://192.168.1.42:8081/displays/resultsSimple?fop=A', target))
			.toBe('/proxy/displays/resultsSimple?fop=A');
		expect(resolveCelebrationScoreboardUrl('http://localhost:8080/displays/resultsSimple', 'http://127.0.0.1:8080'))
			.toBe('/proxy/displays/resultsSimple');
		expect(resolveCelebrationScoreboardUrl('https://scoreboards.example/display', target))
			.toBe('https://scoreboards.example/display');
		expect(resolveCelebrationScoreboardUrl('javascript:alert(1)', target)).toBe('');
		expect(resolveCelebrationScoreboardUrl('//evil.example/display', target)).toBe('');
	});

	it('matches and rewrites /proxy paths and redirect locations without affecting other paths', () => {
		expect(isProxyPath('/proxy')).toBe(true);
		expect(isProxyPath('/proxy/displays/resultsSimple')).toBe(true);
		expect(isProxyPath('/proxy?v-r=push')).toBe(true);
		expect(isProxyPath('/ws')).toBe(false);
		expect(isProxyPath('/?token=abc')).toBe(false);
		expect(isProxyPath('/proxy-other')).toBe(false);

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
		} finally {
			await rm(localDir, { recursive: true, force: true });
		}
	});

	it('builds the OWLCMS origin from its WebSocket peer address and listener information', () => {
		expect(buildOwlcmsOrigin({
			remoteAddress: '::ffff:192.168.1.42',
			scheme: 'http',
			port: 8081
		})).toBe('http://192.168.1.42:8081');

		expect(buildOwlcmsOrigin({
			remoteAddress: '2001:db8::42',
			scheme: 'https',
			port: 8443
		})).toBe('https://[2001:db8::42]:8443');

		expect(buildOwlcmsOrigin({
			remoteAddress: 'unknown remote',
			scheme: 'http',
			port: 8080
		})).toBe('');
	});

	it('forwards /proxy directly to the OWLCMS target and ignores _target overrides', async () => {
		const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
		const request = (port, path) => new Promise((resolve, reject) => {
			http.get({ host: '127.0.0.1', port, path }, (res) => {
				let body = '';
				res.on('data', (chunk) => (body += chunk));
				res.on('end', () => resolve({ status: res.statusCode, body }));
			}).on('error', reject);
		});

		const savedTarget = getOwlcmsTarget();
		let otherHits = 0;
		const owlcms = http.createServer((req, res) => res.end(`owlcms:${req.url}`));
		const other = http.createServer((req, res) => {
			otherHits++;
			res.end('other');
		});
		const owlcmsPort = await listen(owlcms);
		const otherPort = await listen(other);
		setOwlcmsTarget(`http://127.0.0.1:${owlcmsPort}`);

		const proxy = createOwlcmsProxyMiddleware();
		const tracker = http.createServer((req, res) => {
			if (isProxyPath(req.url)) {
				return proxy(req, res, () => {
					res.statusCode = 404;
					res.end('not found');
				});
			}
			res.end('tracker');
		});
		const trackerPort = await listen(tracker);

		try {
			const direct = await request(trackerPort, '/proxy/displays/resultsLeaders?fop=A');
			expect(direct.status).toBe(200);
			expect(direct.body).toBe('owlcms:/displays/resultsLeaders?fop=A');

			const attemptedOverride = await request(trackerPort, `/proxy/secret?_target=http://127.0.0.1:${otherPort}`);
			expect(attemptedOverride.status).toBe(200);
			expect(attemptedOverride.body).toContain('owlcms:/secret');
			expect(otherHits).toBe(0);
		} finally {
			setOwlcmsTarget(savedTarget);
			for (const server of [tracker, owlcms, other]) {
				server.closeAllConnections?.();
				await new Promise((resolve) => server.close(resolve));
			}
		}
	});

	it('streams the good-lift clip from a configured local directory', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'celebrations-media-'));
		await writeFile(join(directory, 'goodLift.mp4'), Buffer.from('test video'));

		try {
			const source = registerCelebrationsMediaDirectory(directory);
			const response = await getCelebrationsMedia({
				params: { source, clip: 'good-lift' },
				request: new Request(`http://tracker.test/api/celebrations-media/${source}/good-lift`)
			});

			expect(response.status).toBe(200);
			expect(response.headers.get('Content-Type')).toBe('video/mp4');
			expect(Number(response.headers.get('Content-Length'))).toBeGreaterThan(0);
			await response.body?.cancel();
		} finally {
			await rm(directory, { recursive: true, force: true });
		}
	});

	it('uses a visible full-decision SSE payload as the video trigger', () => {
		expect(resolveVisibleDecisionVideo('decision', {
			visible: true,
			type: 'FULL_DECISION',
			isSingleReferee: false,
			ref1: 'good',
			ref2: 'bad',
			ref3: 'good'
		})).toBe('goodLift');

		expect(resolveVisibleDecisionVideo('decision', {
			visible: true,
			type: 'FULL_DECISION',
			recordKind: 'new',
			isSingleReferee: false,
			ref1: 'good',
			ref2: 'bad',
			ref3: 'good'
		})).toBe('newRecord');

		expect(resolveVisibleDecisionVideo('decision', {
			visible: true,
			type: 'DOWN_SIGNAL',
			isSingleReferee: false,
			ref1: null,
			ref2: null,
			ref3: null
		})).toBeNull();
	});
});