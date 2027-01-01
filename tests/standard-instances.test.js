import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, existsSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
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
			expect(['default', 'nogrid', 'grid', 'public', 'transparent'].map((name) => option(`${plugin}/${name}`, 'theme').default)).toEqual(['responsive', 'nogrid', 'grid', 'public', 'transparent']);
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

	it('use the settings that were saved before there were themes', async () => {
		mkdirSync(join(settings, 'default'), { recursive: true });
		writeFileSync(join(settings, 'default/config-override.json5'), '{ "options": [{ "key": "language", "default": "fr" }] }');
		await registry.refreshDropins();
		expect(option('rankings/default', 'language').default).toBe('fr');
		expect(option('rankings/default', 'theme').default).toBe('responsive');
		expect(registry.getDropinProblems()).toEqual([]);
	});

	it('are the themes of OWLCMS for the attempt board, and the first one keeps the settings that it had', async () => {
		expect(registry.pageType('attempt-board')).toBe('attempt-board/default');
		mkdirSync(join(tracker, 'settings/attempt-board/default'), { recursive: true });
		writeFileSync(join(tracker, 'settings/attempt-board/default/config-override.json5'), '{ "options": [{ "key": "showPlates", "default": false }] }');
		await registry.refreshDropins();
		expect(['default', 'grid', 'public', 'transparent'].map((name) => option(`attempt-board/${name}`, 'theme').default)).toEqual(['nogrid', 'grid', 'public', 'transparent']);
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

	it('can be copied, with their theme', async () => {
		expect(await send('rankings/public', 'copyInstance', { instanceName: 'Main Hall', showLeaders: true })).toMatchObject({ success: true });
		expect(readdirSync(settings)).toEqual(['main-hall']);
		expect(option('rankings/main-hall', 'theme').default).toBe('public');
		expect(option('rankings/main-hall', 'showCurrentAttempt').default).toBe(false);
		expect(option('rankings/main-hall', 'showLeaders').default).toBe(true);
		expect((await send('rankings/main-hall', 'deleteInstance')).success).toBe(true);
	});
});

describe('the themes of the scoreboards', () => {
	const css = join(tracker, 'settings/css');
	const write = (path, text) => {
		mkdirSync(join(css, path, '..'), { recursive: true });
		writeFileSync(join(css, path), text);
	};
	let themes;
	let route;
	beforeAll(async () => {
		themes = await import('../src/lib/server/board-themes.js');
		route = await import('../src/routes/local/css/[theme]/[file]/+server.js');
	});
	const get = (theme, file) => route.GET({ params: { theme, file }, request: new Request('http://tracker.test/') });
	const text = async (theme, file) => (await get(theme, file)).text();
	const addresses = (element, theme, type) => themes.sheetAddresses(element, theme, type ? registry.getScoreboard(type).instance : null);

	it('are those that come with the tracker when the user has none', async () => {
		const { stylesheetHref } = await import('../src/lib/owlcms-board/stylesheetHref.js');
		for (const theme of ['nogrid', 'grid', 'public', 'transparent']) {
			expect(addresses('results-template', theme, 'rankings/public')).toBe(null);
			expect(stylesheetHref({ stylesDir: theme, sheetAddresses: null }, 'colors')).toMatch(`/owlcms-board/${theme}/colors.css?v=`);
		}
		expect(themes.customThemes()).toEqual([]);
	});

	it('can be changed for all the scoreboards, one style sheet at a time', async () => {
		write('nogrid/results.css', '/* ours */');
		for (const element of ['results-template', 'startlist-template', 'resultsmedals-template']) expect(addresses(element, 'nogrid').results).toMatch('/local/css/nogrid/results.css?v=');
		expect(await text('nogrid', 'results.css')).toBe('/* ours */');
		// the multiple age groups import it
		expect(addresses('resultsfull-template', 'nogrid').resultsMulti).toMatch('/local/css/nogrid/resultsMulti.css?v=');
		expect(await text('nogrid', 'resultsMulti.css')).toMatch(/@import url\('results\.css/);
		expect(await text('nogrid', 'colors.css')).toMatch('--pageBackgroundColor');
		expect(addresses('results-template', 'public')).toBe(null);
	});

	it('are layers, as in OWLCMS: Grid has the changes to No Grid, and Transparent those to Public', async () => {
		const grid = await text('grid', 'colors.css');
		write('nogrid/colors.css', '/* ours */');
		for (const element of ['results-template', 'resultsfull-template', 'startlist-template', 'resultsmedals-template', 'attempt-board-template']) {
			expect(addresses(element, 'grid').colors).toMatch('/local/css/grid/colors.css?v=');
			// only the attempt board of Transparent has something of No Grid
			expect(addresses(element, 'transparent') === null).toBe(element !== 'attempt-board-template');
		}
		expect(grid).not.toMatch('@import');
		expect(await text('grid', 'colors.css')).toMatch(/@import "\.\.\/nogrid\/colors\.css/);
		write('public/results.css', '/* ours */');
		expect(addresses('results-template', 'transparent').results).toMatch('/local/css/transparent/results.css?v=');
		expect(await text('transparent', 'results.css')).toMatch(/@import "\.\.\/public\/results\.css[^]*background: transparent/);
		// the multiple age groups import it from their theme
		expect(await text('transparent', 'resultsMulti.css')).toMatch(/@import url\('results\.css[^]*resultsDecisionSection\.css[^]*background: transparent/);
		expect((await get('transparent', 'resultsDecisionSection.css')).status).toBe(200);
		// the attempt board of Public is that of No Grid
		rmSync(css, { recursive: true });
		write('nogrid/attemptboard.css', '/* ours */');
		expect(addresses('attempt-board-template', 'transparent')).not.toBe(null);
		expect(addresses('results-template', 'public')).toBe(null);
		expect(await text('transparent', 'attemptboard.css')).toMatch(/@import "\.\.\/nogrid\/attemptboard\.css/);
	});

	it('can be made from a layer, and have all their style sheets used', async () => {
		for (const theme of ['grid', 'transparent']) {
			expect(themes.createTheme(`my ${theme}`, theme).success).toBe(true);
			expect(themes.baseTheme(`my ${theme}`)).toBe(theme);
			expect(readdirSync(join(css, `my ${theme}`)).sort()).toEqual(['README.md', 'attemptboard.css', 'colors.css', 'results.css', 'resultsCustomization.css', 'resultsMultiCustomization.css']);
			expect(await text(`my ${theme}`, 'resultsMulti.css')).toMatch(/@import url\('results\.css/);
			expect(await text(`my ${theme}`, 'startListCustomization.css')).toMatch(/@import "resultsCustomization\.css/);
			expect(await text(`my ${theme}`, 'startListCustomization.css')).not.toMatch(/@import "\.\./);
		}
	});

	it('can be made by the user, from the one that is selected', async () => {
		await send('rankings/public', 'copyInstance', { instanceName: 'Hall' });
		expect(await send('rankings/hall', 'createTheme', { themeName: 'paPublic', theme: 'public' })).toMatchObject({ success: true, optionValues: { theme: 'paPublic' } });
		expect(readFileSync(join(css, 'paPublic/colors.css'), 'utf8')).toMatch(/^@import "\.\.\/public\/colors\.css";/);
		// those that import the others are left to the theme that it is made from, and have its changes
		expect(readdirSync(join(css, 'paPublic'))).toEqual(expect.not.arrayContaining(['resultsMulti.css', 'startListCustomization.css', 'resultsMedalsCustomization.css']));
		expect(await text('paPublic', 'startListCustomization.css')).toMatch(/^.*\n?@import "resultsCustomization\.css/);
		expect(themes.customThemes()).toEqual(['paPublic']);
		expect(themes.baseTheme('paPublic')).toBe('public');
		for (const themeName of ['papublic', 'Public', 'responsive', '', '../x', 'a.b']) expect((await send('rankings/hall', 'createTheme', { themeName, theme: 'public' })).success).toBe(false);
		expect((await send('rankings/hall', 'createTheme', { themeName: 'other', theme: 'responsive' })).success).toBe(false);
		expect((await send('credentials', 'createTheme', { themeName: 'other', theme: 'public' })).success).toBe(false);
		expect(readdirSync(css)).toEqual(['paPublic']);
	});

	it('can be made from another one of the user', async () => {
		write('paPublic/colors.css', '@import "../public/colors.css";\n* { --a: 1 }');
		write('paPublic/body.png', 'picture');
		expect(themes.createTheme('paTV', 'paPublic').success).toBe(true);
		expect(readdirSync(join(css, 'paTV')).sort()).toEqual(['README.md', 'body.png', 'colors.css']);
	});

	it('are made from the theme of OWLCMS that they import, not from another one of the user', () => {
		write('paTV/colors.css', '@import "../paPublic/colors.css";');
		write('paTV/resultsMulti.css', "@import url('../transparent/resultsMulti.css');");
		expect(themes.baseTheme('paTV')).toBe('transparent');
		expect(themes.baseTheme('deleted')).toBe('nogrid');
	});

	it('are offered on the home page, with the settings of the boards', () => {
		write('paPublic/colors.css', '');
		const { options } = registry.getScoreboard('rankings/default').config;
		const offered = themes.withCustomThemes(options);
		expect(offered.find(({ key }) => key === 'theme').options).toEqual(['responsive', 'nogrid', 'grid', 'public', 'transparent', 'paPublic']);
		expect(offered.find(({ key }) => key === 'fontSize').visibleWhen.theme).toContain('paPublic');
		expect(options.find(({ key }) => key === 'theme').options).not.toContain('paPublic');
	});

	it('have addresses that change when a file does', () => {
		write('paPublic/colors.css', '');
		const before = addresses('attempt-board-template', 'paPublic');
		utimesSync(join(css, 'paPublic/colors.css'), new Date(), new Date(Date.now() + 5000));
		expect(addresses('attempt-board-template', 'paPublic')).not.toEqual(before);
	});

	it('give nothing outside their folders', async () => {
		write('paPublic/colors.css', '');
		for (const [theme, file] of [['paPublic', '../../x.css'], ['..', 'colors.css'], ['deleted', 'colors.css'], ['nogrid', 'none.css']]) expect((await get(theme, file)).status).toBe(404);
	});

	it('are left for a style sheet that a scoreboard has for itself', async () => {
		await send('medals/public', 'copyInstance', { instanceName: 'Hall' });
		expect(readdirSync(join(tracker, 'settings/medals/hall/files'))).toEqual([]);
		writeFileSync(join(tracker, 'settings/medals/hall/files/colors.css'), '/* hall */');
		const own = addresses('resultsmedals-template', 'public', 'medals/hall');
		expect(own.colors).toMatch('/local/medals/hall/files/colors.css?v=');
		expect(own.results).toMatch('/local/css/public/results.css?v=');
		expect(addresses('resultsmedals-template', 'public', 'medals/public')).toBe(null);
	});

	it('come with a scoreboard that is downloaded', async () => {
		write('paPublic/colors.css', '/* ours */');
		await send('rankings/public', 'copyInstance', { instanceName: 'Hall', theme: 'paPublic' });
		const url = new URL('http://tracker.test/api/plugin-action?plugin=rankings/hall&action=downloadInstance');
		const answer = await actions.POST({ url, request: new Request(url, { method: 'POST' }) });
		const names = new AdmZip(Buffer.from(await answer.arrayBuffer())).getEntries().map(({ entryName }) => entryName);
		expect(names.sort()).toEqual(['css/paPublic/colors.css', 'rankings/hall/config-override.json5']);
	});
});
