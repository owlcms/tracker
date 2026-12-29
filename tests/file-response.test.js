import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const registry = vi.hoisted(() => ({ initialize: vi.fn(), getScoreboard: vi.fn(), getBaseScoreboard: vi.fn() }));
vi.mock('$lib/server/scoreboard-registry.js', () => ({ scoreboardRegistry: registry }));

import { fileResponse, revalidatedFileResponse } from '../src/lib/server/file-response.js';
import { GET } from '../src/routes/api/plugin-asset/+server.js';

let directory;
let file;
beforeAll(async () => {
	directory = await mkdtemp(join(tmpdir(), 'file-response-'));
	file = join(directory, 'clip.webm');
	await writeFile(file, '0123456789');
});
afterAll(() => rm(directory, { recursive: true, force: true }));

const request = (range) => new Request('http://tracker.test/', { headers: range ? { range } : {} });
const answer = (range) => fileResponse(file, { request: request(range), headers: { 'Content-Type': 'video/webm' } });

describe('a streamed file', () => {
	it('is sent whole, or the part asked for', async () => {
		const whole = await answer();
		expect([whole.status, whole.headers.get('Content-Type'), await whole.text()]).toEqual([200, 'video/webm', '0123456789']);
		for (const [range, text, sent] of [['bytes=2-4', '234', '2-4'], ['bytes=7-', '789', '7-9'], ['bytes=-2', '89', '8-9'], ['bytes=8-99', '89', '8-9']]) {
			const part = await answer(range);
			expect([part.status, part.headers.get('Content-Range'), await part.text()], range).toEqual([206, `bytes ${sent}/10`, text]);
		}
	});

	it('refuses a part that does not exist, and a missing file', async () => {
		for (const range of ['bytes=10-', 'bytes=5-2', 'bytes=-', 'other']) expect((await answer(range)).status, range).toBe(416);
		expect(await fileResponse(join(directory, 'none'), { request: request(), headers: {} })).toBeNull();
	});
});

describe('a file that can be replaced under the same address', () => {
	let flag;
	const ask = (etag, path = flag) => revalidatedFileResponse(path, {
		request: new Request('http://tracker.test/', { headers: etag ? { 'if-none-match': etag } : {} }),
		headers: { 'Content-Type': 'image/svg+xml' }
	});
	// as when owlcms sends the flags: the file is written again, at another time
	let seconds = 1000;
	const write = async (content) => {
		await writeFile(flag, content);
		await utimes(flag, seconds, seconds++);
	};
	beforeAll(async () => {
		flag = join(directory, 'CAN.svg');
		await write('<svg>one</svg>');
	});

	it('is sent once, then only when it is different', async () => {
		const first = await ask();
		const etag = first.headers.get('ETag');
		expect([first.status, first.headers.get('Cache-Control'), first.headers.get('Content-Type'), await first.text()])
			.toEqual([200, 'no-cache', 'image/svg+xml', '<svg>one</svg>']);

		const again = await ask(etag);
		expect([again.status, again.headers.get('ETag'), await again.text()]).toEqual([304, etag, '']);

		// same contents, sent again by owlcms
		await write('<svg>one</svg>');
		expect((await ask(etag)).status).toBe(304);

		// another flag, of the same size
		await write('<svg>two</svg>');
		const changed = await ask(etag);
		expect([changed.status, await changed.text()]).toEqual([200, '<svg>two</svg>']);
		expect(changed.headers.get('ETag')).not.toBe(etag);
	});

	it('accepts the fingerprint as a proxy can change it', async () => {
		const etag = (await ask()).headers.get('ETag');
		expect((await ask(`"other", W/${etag}`)).status).toBe(304);
		expect((await ask('"other"')).status).toBe(200);
	});

	it('is not found when it is missing, or a folder', async () => {
		expect(await ask(null, join(directory, 'none.svg'))).toBeNull();
		expect(await ask(null, directory)).toBeNull();
	});
});

describe('the files that a plugin serves', () => {
	const get = (asset, range) => {
		registry.getScoreboard.mockReturnValue({ getAsset: () => asset, config: {} });
		return GET({ url: new URL('http://tracker.test/api/plugin-asset?plugin=p&name=n&v=1'), request: request(range) });
	};
	beforeEach(() => registry.getBaseScoreboard.mockReturnValue(null));

	it('are content, or a file that is streamed', async () => {
		expect(await (await get({ content: '<svg/>', contentType: 'image/svg+xml' })).text()).toBe('<svg/>');
		const part = await get({ file, contentType: 'video/webm' }, 'bytes=0-1');
		expect([part.status, part.headers.get('Cache-Control'), await part.text()]).toEqual([206, 'public, max-age=31536000, immutable', '01']);
		expect((await get({ file: join(directory, 'none'), contentType: 'video/webm' })).status).toBe(404);
		expect((await get(null)).status).toBe(404);
	});
});
