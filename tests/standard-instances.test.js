import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Vitest does not let its modules use the import of Node
vi.mock('../src/lib/server/native-import.js', () => ({ importFile: (address) => import(/* @vite-ignore */ address) }));

// a tracker of its own: the user's settings are found from the current folder
const before = process.cwd();
const tracker = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-standard-instances-')));
process.chdir(tracker);
writeFileSync(join(tracker, 'package.json'), '{ "type": "module" }');

const settings = join(tracker, 'settings/rankings');
let registry;
let actions;
beforeAll(async () => {
	({ scoreboardRegistry: registry } = await import('../src/lib/server/scoreboard-registry.js'));
	actions = await import('../src/routes/api/plugin-action/+server.js');
	await registry.initialize();
});
afterAll(() => {
	process.chdir(before);
	rmSync(tracker, { recursive: true, force: true });
});
beforeEach(async () => {
	rmSync(join(tracker, 'settings'), { recursive: true, force: true });
	await registry.refreshDropins();
});

const send = async (plugin, action, values = {}) => {
	const url = new URL(`http://tracker.test/api/plugin-action?${new URLSearchParams({ plugin, action })}`);
	return (await actions.POST({ url, request: new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) }) })).json();
};
const option = (type, key) => registry.getScoreboard(type).config.options.find((candidate) => candidate.key === key);

describe('the instances that come with a plugin', () => {
	it('are there without any settings, for each of the standard scoreboards', () => {
		for (const plugin of ['start-order', 'lifting-order', 'rankings', 'multi-age-groups']) {
			expect(['default', 'nogrid', 'grid', 'public', 'transparent'].map((name) => option(`${plugin}/${name}`, 'style').default)).toEqual(['responsive', 'nogrid', 'grid', 'public', 'transparent']);
			expect(option(`${plugin}/public`, 'showCurrentAttempt').default).toBe(false);
		}
		expect(existsSync(settings)).toBe(false);
	});

	it('have the address of the plugin for the first one', async () => {
		expect(registry.pageType('rankings')).toBe('rankings/default');
		expect(registry.pageType('rankings/public')).toBe('rankings/public');
		expect(registry.pageType('celebrations')).toBe('celebrations');
		expect(registry.pageType('credentials')).toBe('credentials');
		expect(await send('lifting-order', 'saveOptions', { showRecords: false })).toMatchObject({ success: true });
		expect(option('lifting-order/default', 'showRecords').default).toBe(false);
		expect(option('lifting-order/public', 'showRecords').default).toBe(true);
	});

	it('use the settings that were saved before there were styles', async () => {
		mkdirSync(join(settings, 'default'), { recursive: true });
		writeFileSync(join(settings, 'default/config-override.json5'), '{ "options": [{ "key": "language", "default": "fr" }] }');
		await registry.refreshDropins();
		expect(option('rankings/default', 'language').default).toBe('fr');
		expect(option('rankings/default', 'style').default).toBe('responsive');
		expect(registry.getDropinProblems()).toEqual([]);
	});

	it('are the styles of OWLCMS for the attempt board, and the first one keeps the settings that it had', async () => {
		expect(registry.pageType('attempt-board')).toBe('attempt-board/default');
		mkdirSync(join(tracker, 'settings/attempt-board/default'), { recursive: true });
		writeFileSync(join(tracker, 'settings/attempt-board/default/config-override.json5'), '{ "options": [{ "key": "showPlates", "default": false }] }');
		await registry.refreshDropins();
		expect(['default', 'grid', 'public', 'transparent'].map((name) => option(`attempt-board/${name}`, 'style').default)).toEqual(['nogrid', 'grid', 'public', 'transparent']);
		expect(['default', 'public'].map((name) => option(`attempt-board/${name}`, 'showPlates').default)).toEqual([false, true]);
		expect(registry.getDropinProblems()).toEqual([]);
	});

	it('cannot be deleted, nor have their names taken', async () => {
		expect((await send('rankings/public', 'deleteInstance')).success).toBe(false);
		for (const instanceName of ['Public', 'No Grid', 'nogrid']) expect((await send('rankings', 'createInstance', { instanceName })).success).toBe(instanceName === 'No Grid');
		expect(registry.getScoreboard('rankings/public')).toBeDefined();
	});

	it('can be downloaded before anything is saved', async () => {
		const url = new URL('http://tracker.test/api/plugin-action?plugin=rankings/public&action=downloadInstance');
		const answer = await actions.POST({ url, request: new Request(url, { method: 'POST' }) });
		expect(answer.status).toBe(200);
		const names = new AdmZip(Buffer.from(await answer.arrayBuffer())).getEntries().map(({ entryName }) => entryName);
		expect(names).toContain('rankings/public/config-override.json5');
	});

	it('can be copied, with their style', async () => {
		expect(await send('rankings/public', 'copyInstance', { instanceName: 'Main Hall', showLeaders: true })).toMatchObject({ success: true });
		expect(readdirSync(settings)).toEqual(['main-hall']);
		expect(option('rankings/main-hall', 'style').default).toBe('public');
		expect(option('rankings/main-hall', 'showCurrentAttempt').default).toBe(false);
		expect(option('rankings/main-hall', 'showLeaders').default).toBe(true);
		expect((await send('rankings/main-hall', 'deleteInstance')).success).toBe(true);
	});
});

describe('the style sheets of a copy', () => {
	const files = join(settings, '../medals/hall/files');
	const text = (name) => readFileSync(join(files, name), 'utf8');
	const sheets = async () => (await import('../src/lib/server/instance-style-sheets.js'));
	const instance = () => registry.getScoreboard('medals/hall').instance;
	beforeEach(async () => {
		expect(await send('medals/public', 'copyInstance', { instanceName: 'Hall' })).toMatchObject({ success: true });
	});

	it('are all those of the board, with the ones that they import and the originals', () => {
		const names = ['colors.css', 'results.css', 'resultsCustomization.css', 'resultsMedalsCustomization.css'];
		expect(readdirSync(files).sort()).toEqual(['README.md', ...names, ...names.map((name) => `original-${name}`), 'style-sheets.json'].sort());
		expect(text('resultsMedalsCustomization.css')).toMatch(/^@import "resultsCustomization\.css";/);
		expect(text('results.css')).toBe(text('original-results.css'));
	});

	it('are used by the copy and by no other', async () => {
		const { ownStyleSheets } = await sheets();
		const own = ownStyleSheets(instance(), 'public');
		expect(own).toMatchObject({ url: '/local/medals/hall/files', names: expect.arrayContaining(['colors.css']) });
		expect(ownStyleSheets(instance(), 'nogrid')).toBe(null);
		expect(ownStyleSheets(registry.getScoreboard('medals/public').instance, 'public')).toBe(null);
		// one that was deleted is that of OWLCMS
		rmSync(join(files, 'colors.css'));
		expect(ownStyleSheets(instance(), 'public').names).not.toContain('colors.css');
	});

	it('keep their changes when the copy is copied', async () => {
		writeFileSync(join(files, 'colors.css'), ':root {}');
		expect(await send('medals/hall', 'copyInstance', { instanceName: 'Hall 2' })).toMatchObject({ success: true });
		expect(readFileSync(join(files, '../../hall-2/files/colors.css'), 'utf8')).toBe(':root {}');
	});

	it('say which ones OWLCMS has changed since, whatever the user has changed', async () => {
		const { changedInOwlcms } = await sheets();
		const list = JSON.parse(text('style-sheets.json'));
		writeFileSync(join(files, 'colors.css'), ':root {}');
		expect(changedInOwlcms(instance(), list)).toEqual([]);
		writeFileSync(join(files, 'original-results.css'), 'older');
		expect(changedInOwlcms(instance(), list)).toEqual(['results.css']);
	});

	it('are those of the attempt board for its copies', async () => {
		expect(await send('attempt-board/public', 'copyInstance', { instanceName: 'Hall' })).toMatchObject({ success: true });
		const own = join(tracker, 'settings/attempt-board/hall/files');
		expect(readdirSync(own).sort()).toEqual(['README.md', 'attemptboard.css', 'colors.css', 'original-attemptboard.css', 'original-colors.css', 'style-sheets.json']);
		expect(readFileSync(join(own, 'attemptboard.css'), 'utf8')).toContain('.attemptBoard');
	});

	it('are complete for the styles that are made from another one', async () => {
		for (const style of ['grid', 'transparent']) {
			expect(await send(`multi-age-groups/${style}`, 'copyInstance', { instanceName: `My ${style}` })).toMatchObject({ success: true });
			const own = join(tracker, `settings/multi-age-groups/my-${style}/files`);
			const names = readdirSync(own);
			expect(names).toEqual(expect.arrayContaining(['colors.css', 'results.css', 'resultsMulti.css', 'resultsMultiCustomization.css']));
			for (const name of names.filter((name) => name.endsWith('.css'))) {
				for (const [, imported] of readFileSync(join(own, name), 'utf8').matchAll(/@import\s+(?:url\()?["'](?:\.\/)?([^"']+)/g)) expect(names).toContain(imported);
			}
			expect(readFileSync(join(own, 'colors.css'), 'utf8')).toMatch(style === 'grid' ? /--TableBorders: var\(--pageTextColor\)/ : /--pageBackgroundColor: transparent/);
			// the page loads these instead of those of OWLCMS
			const { ownStyleSheets } = await sheets();
			const { stylesheetHref } = await import('../src/lib/owlcms-board/stylesheetHref.js');
			const ownSheets = ownStyleSheets(registry.getScoreboard(`multi-age-groups/my-${style}`).instance, style);
			expect(stylesheetHref({ stylesDir: style, ownSheets }, 'colors')).toMatch(`/local/multi-age-groups/my-${style}/files/colors.css?v=`);
			expect(stylesheetHref({ stylesDir: style, ownSheets: null }, 'colors')).toMatch(`/owlcms-board/${style}/colors.css?v=`);
		}
	});

	it('are not there for the style of the tracker', async () => {
		expect(await send('rankings/default', 'copyInstance', { instanceName: 'Plain' })).toMatchObject({ success: true });
		expect(readdirSync(join(settings, 'plain/files'))).toEqual([]);
	});
});
