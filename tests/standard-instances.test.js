import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, existsSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Vitest does not let its modules use the import of Node
vi.mock('../src/lib/server/native-import.js', () => ({ importFile: (address) => import(/* @vite-ignore */ address) }));

// nothing is opened on this computer by the tests
const opened = vi.hoisted(() => []);
vi.mock('../src/lib/server/open-file.js', async (original) => ({ ...(await original()), openWithDefaultApplication: async (path) => { opened.push(path); } }));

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
const sendThemes = async (values, { address = '127.0.0.1', headers = {} } = {}) => {
	const { POST } = await import('../src/routes/api/themes/+server.js');
	const request = new Request('http://tracker.test/api/themes', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(values) });
	const answer = await POST({ request, getClientAddress: () => address });
	return { status: answer.status, ...(await answer.json()) };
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
	const folder = join(tracker, 'settings/themes');
	const write = (path, text) => {
		mkdirSync(join(folder, path, '..'), { recursive: true });
		writeFileSync(join(folder, path), text);
	};
	let themes;
	let route;
	let folderRoute;
	beforeAll(async () => {
		themes = await import('../src/lib/server/board-themes.js');
		route = await import('../src/routes/local/css/[theme]/[file]/+server.js');
		folderRoute = await import('../src/routes/local/css/[theme]/[folder]/[file]/+server.js');
	});
	const get = (path, file) => {
		const [theme, part] = path.split('/');
		return (part ? folderRoute : route).GET({ params: { theme, file, ...(part ? { folder: part } : {}) }, request: new Request('http://tracker.test/') });
	};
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
		write('nogrid/css/results.css', '/* ours */');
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
		write('nogrid/css/colors.css', '/* ours */');
		for (const element of ['results-template', 'resultsfull-template', 'startlist-template', 'resultsmedals-template', 'attempt-board-template']) {
			expect(addresses(element, 'grid').colors).toMatch('/local/css/grid/colors.css?v=');
			// only the attempt board of Transparent has something of No Grid
			expect(addresses(element, 'transparent') === null).toBe(element !== 'attempt-board-template');
		}
		expect(grid).not.toMatch('@import');
		expect(await text('grid', 'colors.css')).toMatch(/@import "\.\.\/nogrid\/colors\.css/);
		write('public/css/results.css', '/* ours */');
		expect(addresses('results-template', 'transparent').results).toMatch('/local/css/transparent/results.css?v=');
		expect(await text('transparent', 'results.css')).toMatch(/@import "\.\.\/public\/results\.css[^]*background: transparent/);
		// the multiple age groups import it from their theme
		expect(await text('transparent', 'resultsMulti.css')).toMatch(/@import url\('results\.css[^]*resultsDecisionSection\.css[^]*background: transparent/);
		expect((await get('transparent', 'resultsDecisionSection.css')).status).toBe(200);
		// the attempt board of Public is that of No Grid
		rmSync(folder, { recursive: true });
		write('nogrid/css/attemptboard.css', '/* ours */');
		expect(addresses('attempt-board-template', 'transparent')).not.toBe(null);
		expect(addresses('results-template', 'public')).toBe(null);
		expect(await text('transparent', 'attemptboard.css')).toMatch(/@import "\.\.\/nogrid\/attemptboard\.css/);
	});

	it('can be made from a layer, and have all their style sheets used', async () => {
		for (const theme of ['grid', 'transparent']) {
			expect(themes.createTheme(`my ${theme}`, theme).success).toBe(true);
			expect(themes.baseTheme(`my ${theme}`)).toBe(theme);
			expect(readdirSync(join(folder, `my ${theme}`)).sort()).toEqual(['README.md', 'assets', 'css', 'css-public', 'css-video']);
			for (const part of ['css', 'css-public']) expect(readdirSync(join(folder, `my ${theme}`, part)).sort()).toEqual(['attemptboard.css', 'colors.css', 'results.css', 'resultsCustomization.css', 'resultsMultiCustomization.css']);
			expect(await text(`my ${theme}/css-public`, 'resultsMulti.css')).toMatch(/@import url\('results\.css/);
			expect(await text(`my ${theme}/css-public`, 'startListCustomization.css')).toMatch(/@import "resultsCustomization\.css/);
			expect(await text(`my ${theme}/css-public`, 'startListCustomization.css')).not.toMatch(/@import "\.\./);
		}
	});

	it('can be made by the user, from the one that is selected', async () => {
		expect(await sendThemes({ action: 'create', name: 'paPublic', theme: 'public' })).toMatchObject({ success: true, name: 'paPublic' });
		expect(readFileSync(join(folder, 'paPublic/css-public/colors.css'), 'utf8')).toMatch(/^@import "\.\.\/public\/colors\.css";\n@import "\.\.\/css\/colors\.css";/);
		// the video stream would have the background of the room
		for (const file of readdirSync(join(folder, 'paPublic/css'))) expect(readFileSync(join(folder, 'paPublic/css', file), 'utf8')).not.toMatch('@import');
		expect(readdirSync(join(folder, 'paPublic/css-video'))).toEqual([]);
		// those that import the others are left to the theme that it is made from, and have its changes
		expect(readdirSync(join(folder, 'paPublic/css-public'))).toEqual(expect.not.arrayContaining(['resultsMulti.css', 'startListCustomization.css', 'resultsMedalsCustomization.css']));
		expect(await text('paPublic/css-public', 'startListCustomization.css')).toMatch(/^.*\n?@import "resultsCustomization\.css/);
		expect(themes.customThemes()).toEqual(['paPublic']);
		expect(themes.baseTheme('paPublic')).toBe('public');
		// the last ones have the address of another one
		for (const name of ['papublic', 'Public', 'responsive', '', undefined, '../x', 'a.b', 'default', 'paPublic -']) expect((await sendThemes({ action: 'create', name, theme: 'public' })).success).toBe(false);
		// a page of another site cannot send JSON
		expect((await sendThemes({ action: 'create', name: 'other', theme: 'public' }, { headers: { 'content-type': 'text/plain' } })).status).toBe(415);
		expect(readdirSync(folder)).toEqual(['paPublic']);
	});

	it('can be made from another one of the user', async () => {
		write('paPublic/css/colors.css', '@import "../public/colors.css";\n* { --a: 1 }');
		write('paPublic/assets/background.png', 'picture');
		expect(themes.createTheme('paTV', 'paPublic').success).toBe(true);
		expect(readdirSync(join(folder, 'paTV')).sort()).toEqual(['README.md', 'assets', 'css', 'css-public', 'css-video']);
		expect(['css', 'css-public', 'assets'].map((part) => readdirSync(join(folder, 'paTV', part)))).toEqual([['colors.css'], [], ['background.png']]);
	});

	it('are made from the theme of OWLCMS that they import, not from another one of the user', () => {
		write('paTV/css/colors.css', '@import "../paPublic/colors.css";');
		write('paTV/css/resultsMulti.css', "@import url('../transparent/resultsMulti.css');");
		expect(themes.baseTheme('paTV')).toBe('transparent');
		expect(themes.baseTheme('deleted')).toBe('nogrid');
		// those of the room say it first
		write('paTV/css-public/results.css', '@import "../grid/results.css";');
		expect(themes.baseTheme('paTV')).toBe('grid');
	});

	it('are for the room with public=true: Public, or the version of the user', async () => {
		for (const theme of ['nogrid', 'transparent', 'responsive', 'deleted', undefined]) expect([themes.themeFor({ theme, public: true }), themes.boardTheme({ theme, public: 'true' })]).toEqual(['public', 'public']);
		// as in OWLCMS, video=true wins
		expect(themes.boardTheme({ theme: 'nogrid', public: true, video: true })).toBe('transparent');
		expect(themes.boardTheme({ theme: 'nogrid', public: false })).toBe('nogrid');
		write('blue/css-public/colors.css', '@import "../grid/colors.css";');
		expect([themes.themeFor({ theme: 'blue', public: true }), themes.boardTheme({ theme: 'blue', public: true })]).toEqual(['blue', 'grid']);
	});

	it('have the version of the room without its background for the video stream, when they have no other', async () => {
		write('paPublic/css/colors.css', '* { --a: 1 }');
		write('paPublic/css-public/colors.css', '@import "../public/colors.css";\n@import "../css/colors.css";\n* { --pageBackgroundImage: url("assets/background.png") }');
		const sheets = (video) => themes.sheetAddresses('results-template', 'paPublic', null, video);
		expect(sheets(false).colors).toMatch('/local/css/paPublic/css-public/colors.css?v=');
		expect(sheets(true).colors).toMatch('/local/css/paPublic/css-video/colors.css?v=');
		for (const more of [null, 'paPublic/css-video/attemptboard.css']) {
			if (more) write(more, '@import "../css-public/attemptboard.css";');
			expect(await text('paPublic/css-video', 'colors.css')).toMatch(/^@import "\.\.\/css-public\/colors\.css";\n[^]*--pageBackgroundColor: transparent;[^]*--pageBackgroundImage: none;/);
			// one that the room does not have is that of Public, and the sheets that it imports are those for the video
			expect(await text('paPublic/css-video', 'resultsMulti.css')).toMatch(/^[^]*@import url\('results\.css[^]*:host \{\n\tbackground: transparent;\n\}\n$/);
			expect(await text('paPublic/css-video', 'results.css')).toBe(`${await text('paPublic/css-public', 'results.css')}\n:host {\n\tbackground: transparent;\n}\n`);
		}
	});

	it('can have another design for the video stream, with nothing of the room', async () => {
		write('framed/css/colors.css', '* { --a: 1 }');
		write('framed/css-public/colors.css', '@import "../public/colors.css";\n@import "../css/colors.css";\n* { --room: 1 }');
		write('framed/css-public/results.css', '@import "../public/results.css";\n* { --room: 1 }');
		write('framed/css-video/attemptboard.css', '@import "../transparent/attemptboard.css";');
		expect(await text('framed/css-video', 'colors.css')).toBe('@import "original-colors.css";\n@import "../css/colors.css";\n');
		expect(await text('framed/css-video', 'original-colors.css')).toBe(await text('transparent', 'colors.css'));
		expect(await text('framed/css-video', 'results.css')).toBe(await text('transparent', 'results.css'));
		expect(themes.baseTheme('framed')).toBe('public');
	});

	it('have the same in css for both versions, after the theme that they are made from', async () => {
		write('blue/css/results.css', '/* logos */');
		for (const part of ['css-public', 'css-video']) expect(await text(`blue/${part}`, 'results.css')).toMatch(/^@import "original-results\.css";\n@import "\.\.\/css\/results\.css";\n/);
		for (const part of ['css-public', 'css-video']) expect(await text(`blue/${part}`, 'original-results.css')).toBe(await text('public', 'results.css'));
		expect(await text('blue/css', 'results.css')).toBe('/* logos */');
		expect((await get('blue/css', 'colors.css')).status).toBe(404);
	});

	it('find the style sheets and the logos at the addresses of OWLCMS', async () => {
		write('paPublic/css-public/colors.css', '');
		write('paTV/css-public/colors.css', '');
		const at = async (path, file) => {
			const answer = await get(path, file);
			return answer.status === 307 ? new URL(answer.headers.get('location'), `http://tracker.test/local/css/${path}/${file}`).pathname : answer.status;
		};
		expect(await at('paTV/public', 'colors.css')).toBe('/local/css/public/colors.css');
		expect(await at('paTV/paPublic', 'colors.css')).toBe('/local/css/paPublic/colors.css');
		expect(await at('paPublic', 'colors.css')).toBe('/local/css/paPublic/css-public/colors.css');
		expect(await at('logos', 'header_left.png')).toBe('/local/logos/header_left.png');
		for (const path of ['paTV/deleted', 'paTV/..', 'deleted', 'deleted/css']) expect(await at(path, 'colors.css')).toBe(404);
	});

	it('are for the video stream with video=true, whatever the theme', async () => {
		for (const theme of ['nogrid', 'grid', 'public', 'responsive', undefined]) expect(themes.boardTheme({ theme, video: true })).toBe('transparent');
		expect(themes.boardTheme({ theme: 'grid', video: 'false' })).toBe('grid');
		expect(themes.sheetAddresses('results-template', 'grid', null, true)).toBe(null);
		write('public/css/colors.css', '/* ours */');
		expect(themes.sheetAddresses('results-template', 'nogrid', null, true).colors).toMatch('/local/css/transparent/colors.css');
		// the style sheets of a scoreboard are for the room
		await send('medals/public', 'copyInstance', { instanceName: 'Hall' });
		writeFileSync(join(tracker, 'settings/medals/hall/files/colors.css'), '/* hall */');
		expect(themes.sheetAddresses('resultsmedals-template', 'public', registry.getScoreboard('medals/hall').instance, true).colors).toMatch('/local/css/transparent/colors.css');
	});

	it('are offered on the home page, with the settings of the boards', () => {
		write('paPublic/css/colors.css', '');
		const { options } = registry.getScoreboard('rankings/default').config;
		const offered = themes.withCustomThemes(options);
		expect(offered.find(({ key }) => key === 'theme').options).toEqual(['responsive', 'nogrid', 'grid', 'public', 'transparent', 'paPublic']);
		expect(offered.find(({ key }) => key === 'fontSize').visibleWhen.theme).toContain('paPublic');
		expect(options.find(({ key }) => key === 'theme').options).not.toContain('paPublic');
	});

	it('can be the one of all the scoreboards, at their address without a theme', async () => {
		const plugins = ['start-order', 'lifting-order', 'rankings', 'multi-age-groups', 'start-list', 'medals', 'attempt-board'];
		const themesAt = () => [...new Set(plugins.map((plugin) => option(registry.pageType(plugin), 'theme').default))];
		const select = (theme) => sendThemes({ action: 'select', theme });
		write('paPublic/css/colors.css', '@import "../public/colors.css";');
		await registry.refreshDropins();
		for (const theme of ['paPublic', 'grid', 'nogrid']) {
			expect((await select(theme)).success).toBe(true);
			expect([themes.selectedTheme(), themesAt()]).toEqual([theme, [theme]]);
		}
		await select('paPublic');
		// with the settings saved for it; the others keep their addresses
		await send('rankings/papublic', 'saveOptions', { showLeaders: true, theme: 'paPublic' });
		expect(option(registry.pageType('rankings'), 'showLeaders').default).toBe(true);
		for (const type of ['rankings/default', 'rankings/public', 'celebrations']) expect(registry.pageType(type)).toBe(type);
		// the address can name another one
		expect(['grid', 'deleted', '', null].map((theme) => registry.pageType('rankings', theme))).toEqual(['rankings/grid', 'rankings/papublic', 'rankings/papublic', 'rankings/papublic']);
		expect(registry.pageType('rankings/public', 'grid')).toBe('rankings/public');
		for (const theme of ['unknown', '../x', 'responsive', undefined]) expect((await select(theme)).success).toBe(false);
		expect(themes.selectedTheme()).toBe('paPublic');
		// a file that cannot be read, or a theme that was deleted, is none
		rmSync(join(folder, 'paPublic'), { recursive: true });
		expect(themes.selectedTheme()).toBe('');
		expect(registry.pageType('rankings')).toBe('rankings/default');
		await select('grid');
		write('settings.json5', '{');
		expect(themes.selectedTheme()).toBe('');
		await select('');
		expect([themes.selectedTheme(), registry.pageType('rankings')]).toEqual(['', 'rankings/default']);
	});

	it('are on the cards of the home page when selected for all the scoreboards', async () => {
		const { chosenInstance, withoutScoreboards } = await import('../src/lib/plugin-instances.js');
		const instance = (type) => ({ type, instanceOf: type.split('/')[0], instanceName: type });
		const cards = [{ type: 'rankings', mainInstance: 'rankings/b' }, { type: 'credentials', mainInstance: null }];
		const all = [...cards, ...['rankings/a', 'rankings/b', 'credentials/a', 'credentials/b'].map(instance)];
		const chosen = { rankings: 'rankings/a', credentials: 'credentials/b' };
		expect(cards.map((card) => chosenInstance(all, card, chosen).type)).toEqual(['rankings/a', 'credentials/b']);
		expect(cards.map((card) => chosenInstance(all, card, withoutScoreboards(all, chosen)).type)).toEqual(['rankings/b', 'credentials/b']);
	});

	it('can have a title font, which the page loads', async () => {
		write('paPublic/css/colors.css', '@import "../public/colors.css";');
		const fontOf = (theme) => themes.sheetAddresses('results-template', theme).bigtitle;
		expect(fontOf('paPublic')).toBeUndefined();
		write('paPublic/css/bigtitle.css', '@font-face {}');
		expect(fontOf('paPublic')).toMatch(/^\/local\/css\/paPublic\/css-public\/bigtitle\.css\?v=/);
		for (const part of ['css-public', 'css-video']) expect(await text(`paPublic/${part}`, 'bigtitle.css')).toBe('@import "../css/bigtitle.css";\n');
		// that of Public is also for what is made from it, and its files are found
		rmSync(join(folder, 'paPublic/css/bigtitle.css'));
		write('public/css/bigtitle.css', '@font-face {}');
		for (const [theme, path] of [['paPublic', 'paPublic/css-public'], ['transparent', 'transparent']]) {
			expect(fontOf(theme)).toContain(`/local/css/${path}/bigtitle.css`);
			expect(await text(path, 'bigtitle.css')).toBe('@import "../public/bigtitle.css";\n');
		}
		expect(themes.sheetAddresses('results-template', 'grid')?.bigtitle).toBeUndefined();
	});

	it('are offered for their assets only, to a plugin that says so', () => {
		write('paPublic/css/colors.css', '');
		write('assets only/assets/logoLeft.svg', '<svg/>');
		write('public/css/colors.css', '');
		const options = [{ key: 'theme', themeAssets: true, options: [''], default: '' }, { key: 'language', options: ['en'] }];
		expect(themes.withCustomThemes(options).map((offered) => offered.options)).toEqual([['', 'assets only', 'paPublic'], ['en']]);
		expect(themes.filesOfTheme('assets only').map(({ name }) => name)).toEqual(['assets/logoLeft.svg']);
	});

	it('are in the list of each scoreboard, without copies', async () => {
		write('paPublic/css/colors.css', '@import "../public/colors.css";');
		write('assets only/assets/logoLeft.svg', '<svg/>');
		await registry.refreshDropins();
		const plugins = ['start-order', 'lifting-order', 'rankings', 'multi-age-groups', 'start-list', 'medals', 'attempt-board'];
		for (const plugin of plugins) {
			const { config } = registry.getScoreboard(`${plugin}/papublic`);
			expect(config).toMatchObject({ instanceName: 'paPublic', ofTheme: true });
			expect(config.standardInstance).toBeGreaterThan(registry.getScoreboard(`${plugin}/transparent`).config.standardInstance);
			expect(option(`${plugin}/papublic`, 'theme')).toMatchObject({ default: 'paPublic', hidden: true });
			expect(registry.getScoreboard(`${plugin}/assets-only`)).toBeUndefined();
			expect(existsSync(join(tracker, 'settings', plugin))).toBe(false);
		}
		expect(registry.getScoreboard('credentials/papublic')).toBeUndefined();
		// with the same options as the theme that it is made from
		expect(option('rankings/papublic', 'showCurrentAttempt').default).toBe(false);
		write('paPublic/css/colors.css', '@import "../nogrid/colors.css";');
		await registry.refreshDropins();
		expect(option('rankings/papublic', 'showCurrentAttempt').default).toBe(true);
		// the address of a plugin is still that of its first instance
		expect(registry.pageType('rankings')).toBe('rankings/default');
		rmSync(join(folder, 'paPublic'), { recursive: true });
		await registry.refreshDropins();
		for (const plugin of plugins) expect(registry.getScoreboard(`${plugin}/papublic`)).toBeUndefined();
	});

	it('have settings in each list, which stay when the theme is deleted', async () => {
		write('paPublic/css/colors.css', '');
		await registry.refreshDropins();
		expect((await send('rankings/papublic', 'saveOptions', { showLeaders: true, theme: 'paPublic' })).success).toBe(true);
		expect(option('rankings/papublic', 'showLeaders').default).toBe(true);
		expect((await send('rankings/papublic', 'deleteInstance')).success).toBe(false);
		expect((await send('rankings', 'createInstance', { instanceName: 'paPublic' })).success).toBe(false);
		expect((await send('medals', 'createInstance', { instanceName: 'paPublic' })).success).toBe(false);
		rmSync(join(folder, 'paPublic'), { recursive: true });
		await registry.refreshDropins();
		expect(option('rankings/papublic', 'showLeaders').default).toBe(true);
		expect((await send('rankings/papublic', 'deleteInstance')).success).toBe(true);
	});

	it('use the copies that were made for them, and leave those that have another theme', async () => {
		await send('rankings/public', 'copyInstance', { instanceName: 'paPublic', theme: 'paPublic', showLeaders: true });
		await send('medals/public', 'copyInstance', { instanceName: 'paPublic', theme: 'grid' });
		expect(registry.getScoreboard('rankings/papublic').config.ofTheme).toBeUndefined();
		write('paPublic/css/colors.css', '');
		await registry.refreshDropins();
		expect(registry.getScoreboard('rankings/papublic').config.ofTheme).toBe(true);
		expect(option('rankings/papublic', 'showLeaders').default).toBe(true);
		expect(registry.getScoreboard('medals/papublic').config.ofTheme).toBeUndefined();
		expect(option('medals/papublic', 'theme').default).toBe('grid');
	});

	it('say when two have the same address', async () => {
		write('pa TV/css/colors.css', '');
		write('pa-TV/css/colors.css', '');
		write('default/css/colors.css', '');
		await registry.refreshDropins();
		expect(registry.getDropinProblems().map(({ plugin }) => plugin).sort()).toEqual(['settings/themes/default', 'settings/themes/pa-TV']);
		expect(option('rankings/default', 'theme').default).toBe('responsive');
	});

	it('have a folder that can be opened from the computer of the tracker only', async () => {
		const { networkInterfaces } = await import('node:os');
		const own = Object.values(networkInterfaces()).flat().find(({ family, internal }) => family === 'IPv4' && !internal)?.address;
		for (const from of [{ address: '192.0.2.7' }, { headers: { 'x-forwarded-for': '192.0.2.7' } }]) expect((await sendThemes({ action: 'openFolder' }, from)).status).toBe(403);
		vi.stubEnv('FLY_APP_NAME', 'tracker');
		expect((await sendThemes({ action: 'openFolder' })).status).toBe(403);
		vi.unstubAllEnvs();
		expect(opened).toEqual([]);
		for (const address of ['127.0.0.1', '::1', '::ffff:127.0.0.1', own].filter(Boolean)) expect(await sendThemes({ action: 'openFolder' }, { address })).toMatchObject({ success: true });
		expect(new Set(opened)).toEqual(new Set([folder]));
		expect(readFileSync(join(folder, 'README.md'), 'utf8')).toMatch(/local\/css\/myTheme becomes\nmyTheme\/css-public/);
		expect(themes.customThemes()).toEqual([]);
		// what the user writes there stays
		writeFileSync(join(folder, 'README.md'), 'ours');
		await sendThemes({ action: 'openFolder' });
		expect(readFileSync(join(folder, 'README.md'), 'utf8')).toBe('ours');
	});

	it('have addresses that change when a file does', () => {
		write('paPublic/css/colors.css', '');
		const before = addresses('attempt-board-template', 'paPublic');
		utimesSync(join(folder, 'paPublic/css/colors.css'), new Date(), new Date(Date.now() + 5000));
		expect(addresses('attempt-board-template', 'paPublic')).not.toEqual(before);
	});

	it('give nothing outside their folders', async () => {
		write('paPublic/css/colors.css', '');
		for (const [theme, file] of [['paPublic', '../../x.css'], ['paPublic/css', '../../x.css'], ['..', 'colors.css'], ['deleted', 'colors.css'], ['nogrid', 'none.css']]) expect((await get(theme, file)).status).toBe(404);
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

	it('have their logos, backgrounds and videos, of any type', async () => {
		const assets = await import('../src/routes/local/css/[theme]/assets/[file]/+server.js');
		const { hasOwnRoute } = await import('../src/lib/server/folders.js');
		const asset = async (theme, file, headers = {}) => {
			const answer = await assets.GET({ params: { theme, file }, request: new Request('http://tracker.test/', { headers }) });
			return [answer.status, answer.headers.get('content-type'), answer.status < 400 ? await answer.text() : null];
		};
		write('paPublic/assets/logoLeft.svg', '<svg/>');
		write('paPublic/assets/goodLift.svg', '<svg/>');
		write('paPublic/assets/goodLift.webm', 'video');
		expect(await asset('paPublic', 'logoLeft.svg')).toEqual([200, 'image/svg+xml', '<svg/>']);
		// the style sheet does not have to change when a logo has another type
		for (const name of ['logoLeft', 'logoLeft.png']) expect(await asset('paPublic', name)).toEqual([200, 'image/svg+xml', '<svg/>']);
		expect(await asset('paPublic', 'goodLift')).toEqual([200, 'video/webm', 'video']);
		expect(await asset('paPublic', 'goodLift.webm', { range: 'bytes=0-1' })).toEqual([206, 'video/webm', 'vi']);
		for (const [theme, file] of [['paPublic', 'noLift'], ['paPublic', '../css/colors.css'], ['..', 'logoLeft'], ['deleted', 'goodLift']]) expect((await asset(theme, file))[0]).toBe(404);
		for (const address of ['assets/logoLeft.svg?v=1', 'css-public/colors.css', 'css-public/assets/logoLeft']) expect(hasOwnRoute(`/local/css/paPublic/${address}`)).toBe(true);
		// without style sheets, it is not a theme for the scoreboards
		expect(themes.customThemes()).toEqual([]);
	});

	it('have the logos of OWLCMS when they do not have their own', async () => {
		const { themeAsset } = await import('../src/lib/server/theme-assets.js');
		const received = join(tracker, 'cache/logos');
		mkdirSync(received, { recursive: true });
		for (const name of ['header_left.png', 'left.svg', 'right.svg', 'background.png']) writeFileSync(join(received, name), name);
		expect(themeAsset('paPublic', 'logoLeft.png')).toBe(join(received, 'header_left.png'));
		expect(themeAsset('paPublic', 'logoRight')).toBe(join(received, 'right.svg'));
		expect(themeAsset('paPublic', 'background')).toBe(null);
		write('paPublic/assets/logoLeft.jpg', 'ours');
		expect(themeAsset('paPublic', 'logoLeft.png')).toBe(join(folder, 'paPublic/assets/logoLeft.jpg'));
		rmSync(received, { recursive: true });
	});

	it('say how to write the addresses, in the files of a new one', () => {
		expect(themes.createTheme('Blue', 'public').success).toBe(true);
		const read = (name) => readFileSync(join(folder, 'Blue', name), 'utf8');
		for (const name of ['css/colors.css', 'README.md']) expect(read(name)).toMatch(/url\("assets\/logoLeft\.png"\) [^]*url\("\.\.\/\.\.\/logos\/name\.png"\)/);
		expect(read('css/attemptboard.css')).toMatch('url("assets/logoLeft.png")');
		expect(read('README.md')).toMatch('/rankings?video=true');
		expect(read('README.md')).toMatch('logoLeft, logoRight, logoMain');
	});

	it('come with a scoreboard that is downloaded', async () => {
		write('paPublic/css/colors.css', '/* ours */');
		write('paPublic/assets/logoLeft.svg', '<svg/>');
		write('paPublic/css-video/colors.css', '/* ours */');
		await send('rankings/public', 'copyInstance', { instanceName: 'Hall', theme: 'paPublic' });
		const url = new URL('http://tracker.test/api/plugin-action?plugin=rankings/hall&action=downloadInstance');
		const answer = await actions.POST({ url, request: new Request(url, { method: 'POST' }) });
		const names = new AdmZip(Buffer.from(await answer.arrayBuffer())).getEntries().map(({ entryName }) => entryName);
		expect(names.sort()).toEqual(['rankings/hall/config-override.json5', 'themes/paPublic/assets/logoLeft.svg', 'themes/paPublic/css-video/colors.css', 'themes/paPublic/css/colors.css']);
	});
});
