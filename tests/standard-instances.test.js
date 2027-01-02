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
			expect(['default', 'owlcms'].map((name) => option(`${plugin}/${name}`, 'theme').default)).toEqual(['responsive', 'owlcms']);
			for (const key of ['showCurrentAttempt', 'showDecisionSection']) expect(option(`${plugin}/owlcms`, key)).toMatchObject({ type: 'select', default: 'auto' });
			for (const style of ['nogrid', 'grid', 'public', 'transparent']) expect(registry.getScoreboard(`${plugin}/${style}`)).toBeUndefined();
		}
		expect(existsSync(settings)).toBe(false);
	});

	it('start with the one of OWLCMS on the cards, and the addresses without a theme do not change, until the user selects a theme or none', async () => {
		const plugins = ['start-order', 'lifting-order', 'rankings', 'multi-age-groups'];
		const { load } = await import('../src/routes/+page.server.js');
		const shown = async () => {
			const url = new URL('http://tracker.test/');
			const { scoreboards, selectedTheme, themeIsSelected } = await load({ url, cookies: { get: () => undefined }, request: new Request(url), getClientAddress: () => '127.0.0.1' });
			const cards = plugins.map((plugin) => scoreboards.find(({ type }) => type === plugin).mainInstance);
			return { cards, addresses: plugins.map((plugin) => registry.pageType(plugin)), selectedTheme, themeIsSelected };
		};
		const [responsive, owlcms] = ['default', 'owlcms'].map((folder) => plugins.map((plugin) => `${plugin}/${folder}`));
		expect(await shown()).toEqual({ cards: owlcms, addresses: responsive, selectedTheme: 'owlcms', themeIsSelected: false });
		// it is not written: only what the user selects is
		expect(existsSync(join(tracker, 'settings/themes'))).toBe(false);
		await sendThemes({ action: 'select', theme: 'owlcms' });
		expect(await shown()).toEqual({ cards: owlcms, addresses: owlcms, selectedTheme: 'owlcms', themeIsSelected: true });
		await sendThemes({ action: 'select', theme: '' });
		expect(await shown()).toEqual({ cards: responsive, addresses: responsive, selectedTheme: '', themeIsSelected: true });
	});

	it('have the address of the plugin for the first one', async () => {
		expect(registry.pageType('rankings')).toBe('rankings/default');
		expect(registry.pageType('rankings/owlcms')).toBe('rankings/owlcms');
		expect(registry.pageType('celebrations')).toBe('celebrations');
		expect(registry.pageType('credentials')).toBe('credentials');
		expect(await send('lifting-order', 'saveOptions', { showRecords: false })).toMatchObject({ success: true });
		expect(option('lifting-order/default', 'showRecords').default).toBe(false);
		expect(option('lifting-order/owlcms', 'showRecords').default).toBe(true);
	});

	it('use the settings that were saved before there were themes', async () => {
		mkdirSync(join(settings, 'default'), { recursive: true });
		writeFileSync(join(settings, 'default/config-override.json5'), '{ "options": [{ "key": "language", "default": "fr" }] }');
		await registry.refreshDropins();
		expect(option('rankings/default', 'language').default).toBe('fr');
		expect(option('rankings/default', 'theme').default).toBe('responsive');
		expect(registry.getDropinProblems()).toEqual([]);
	});

	it('are the theme of OWLCMS for the attempt board, which keeps the settings that it had', async () => {
		expect(registry.pageType('attempt-board')).toBe('attempt-board/default');
		mkdirSync(join(tracker, 'settings/attempt-board/default'), { recursive: true });
		writeFileSync(join(tracker, 'settings/attempt-board/default/config-override.json5'), '{ "options": [{ "key": "showPlates", "default": false }] }');
		await registry.refreshDropins();
		expect(option('attempt-board/default', 'theme').default).toBe('owlcms');
		expect(registry.getScoreboard('attempt-board/owlcms')).toBeUndefined();
		expect(option('attempt-board/default', 'showPlates').default).toBe(false);
		expect(registry.getDropinProblems()).toEqual([]);
	});

	it('cannot be deleted, nor have their names taken', async () => {
		expect((await send('rankings/owlcms', 'deleteInstance')).success).toBe(false);
		for (const instanceName of ['OWLCMS', 'owlcms', 'OWLCMS 2']) expect((await send('rankings', 'createInstance', { instanceName })).success).toBe(instanceName === 'OWLCMS 2');
		expect(registry.getScoreboard('rankings/owlcms')).toBeDefined();
	});

	it('can be downloaded before anything is saved', async () => {
		const url = new URL('http://tracker.test/api/plugin-action?plugin=rankings/owlcms&action=downloadInstance');
		const answer = await actions.POST({ url, request: new Request(url, { method: 'POST' }) });
		expect(answer.status).toBe(200);
		const names = new AdmZip(Buffer.from(await answer.arrayBuffer())).getEntries().map(({ entryName }) => entryName);
		expect(names).toContain('rankings/owlcms/config-override.json5');
	});

	it('can be copied, with their theme', async () => {
		expect(await send('rankings/owlcms', 'copyInstance', { instanceName: 'Main Hall', showLeaders: true })).toMatchObject({ success: true });
		expect(readdirSync(settings)).toEqual(['main-hall']);
		expect(option('rankings/main-hall', 'theme').default).toBe('owlcms');
		expect(option('rankings/main-hall', 'showCurrentAttempt').default).toBe('auto');
		expect(option('rankings/main-hall', 'showLeaders').default).toBe(true);
		expect((await send('rankings/main-hall', 'deleteInstance')).success).toBe(true);
	});

	it('have a style at the addresses with the name of a style of OWLCMS', async () => {
		const { load } = await import('../src/routes/[...plugin=plugin]/+page.server.js');
		const at = async (address) => {
			const url = new URL(address, 'http://tracker.test');
			return load({ params: { plugin: url.pathname.slice(1) }, url, cookies: { get: () => undefined }, request: new Request(url), setHeaders: () => {} }).then(() => null, ({ status, location }) => [status, location]);
		};
		expect(await at('/rankings/public?fop=A')).toEqual([307, '/rankings/owlcms?fop=A&public=true']);
		expect(await at('/rankings/transparent?fop=A')).toEqual([307, '/rankings/owlcms?fop=A&video=true']);
		expect(await at('/rankings/grid?fop=A')).toEqual([307, '/rankings/owlcms?fop=A&grid=true']);
		expect([await at('/rankings/nogrid?fop=A'), await at('/rankings/nogrid')]).toEqual([[307, '/rankings/owlcms?fop=A'], [307, '/rankings/owlcms']]);
		// the first one of the attempt board is that of OWLCMS
		expect(await at('/attempt-board/public')).toEqual([307, '/attempt-board/default?public=true']);
		// not for what has no styles, nor for one of the user
		expect([registry.styleAddress('credentials/public'), registry.styleAddress('rankings/owlcms'), registry.styleAddress('unknown/public')]).toEqual([null, null, null]);
		await send('rankings/owlcms', 'copyInstance', { instanceName: 'Public' });
		expect([registry.getScoreboard('rankings/public').config.instanceName, registry.styleAddress('rankings/public')]).toEqual(['Public', null]);
	});

	it('have the choice of the style on their cards, and it is in the address that they open', async () => {
		const { chosenSubInstance, subInstancesOf } = await import('../src/lib/plugin-instances.js');
		const scoreboards = ['start-order/owlcms', 'lifting-order/owlcms', 'rankings/owlcms', 'multi-age-groups/owlcms', 'start-list/owlcms', 'medals/owlcms', 'attempt-board/default', 'session-views'];
		for (const type of scoreboards) {
			const { inAddress } = subInstancesOf(registry.getScoreboard(type), { theme: 'owlcms' });
			expect(Object.keys(inAddress)).toEqual(['nogrid', 'grid', 'public', 'transparent']);
			expect([inAddress.grid, inAddress.transparent]).toEqual([{ grid: 'true' }, { video: 'true' }]);
			// it is not one of the settings
			expect(option(type, 'style')).toBeUndefined();
		}
		// the theme that adapts to the screen has none
		expect([subInstancesOf(registry.getScoreboard('rankings/default'), { theme: 'responsive' }), subInstancesOf(registry.getScoreboard('celebrations'), {})]).toEqual([null, null]);
		const styles = registry.getScoreboard('session-views').config.subInstances;
		expect([chosenSubInstance(styles, 'grid', { style: 'transparent' }), chosenSubInstance(styles, undefined, { style: 'transparent' }), chosenSubInstance(styles, 'unknown', { style: '', other: 'grid' })]).toEqual(['grid', 'transparent', 'public']);
	});

	it('are shared by the cards of their section, which have no + button', async () => {
		const { canAddInstance } = await import('../src/lib/plugin-instances.js');
		const { load } = await import('../src/routes/+page.server.js');
		const url = new URL('http://tracker.test/');
		const { scoreboards } = await load({ url, cookies: { get: () => undefined }, request: new Request(url), getClientAddress: () => '127.0.0.1' });
		const card = (type) => scoreboards.find((scoreboard) => scoreboard.type === type);
		for (const type of ['start-order', 'lifting-order', 'rankings', 'multi-age-groups', 'start-list', 'medals', 'attempt-board']) expect(canAddInstance(card(type), {})).toBe(false);
		// the instances of the other sections are not shared. And without any instance, there is no other way to make one
		expect([canAddInstance(card('credentials'), {}), canAddInstance(card('rankings'), null)]).toEqual([true, true]);
	});
});

describe('the themes of the scoreboards', () => {
	const folder = join(tracker, 'settings/themes');
	const write = (path, text) => {
		mkdirSync(join(folder, path, '..'), { recursive: true });
		writeFileSync(join(folder, path), text);
	};
	const places = ['css', 'css-grid', 'css-public', 'css-video'];
	let themes;
	let route;
	beforeAll(async () => {
		themes = await import('../src/lib/server/board-themes.js');
		route = await import('../src/routes/local/css/[theme]/[place]/[file]/+server.js');
	});
	const get = (path, file) => {
		const [theme, place] = path.split('/');
		return route.GET({ params: { theme, place, file }, request: new Request('http://tracker.test/') });
	};
	const text = async (path, file) => (await get(path, file)).text();
	const addresses = (element, theme, place = 'css', type = null) => themes.sheetAddresses(element, theme, place, type ? registry.getScoreboard(type).instance : null);

	it('are those that come with the tracker when the user has none', async () => {
		const { stylesheetHref } = await import('../src/lib/owlcms-board/stylesheetHref.js');
		for (const place of places) {
			expect(addresses('results-template', 'owlcms', place, 'rankings/owlcms')).toBe(null);
			expect(stylesheetHref({ stylesDir: `owlcms/${place}`, sheetAddresses: null }, 'colors')).toMatch(`/owlcms-board/owlcms/${place}/colors.css?v=`);
		}
		expect(themes.customThemes()).toEqual([]);
	});

	it('are complete, and import nothing from another theme', () => {
		themes.createTheme('ours', 'owlcms');
		for (const theme of [join(before, 'static/owlcms-board/owlcms'), join(folder, 'ours'), join(folder, 'ours/original')]) {
			for (const place of places) {
				const names = readdirSync(join(theme, place));
				expect(names).toEqual(expect.arrayContaining(['colors', 'results', 'resultsCustomization', 'resultsMulti', 'resultsMultiCustomization', 'startListCustomization', 'resultsMedalsCustomization', 'attemptboard'].map((name) => `${name}.css`)));
				for (const name of names) {
					for (const [, address] of readFileSync(join(theme, place, name), 'utf8').matchAll(/@import\s+(?:url\()?["']?([^"')?;]+)/g)) {
						expect(address).toMatch(/^(\.\/|\.\.\/css(-grid|-public|-video)?\/)?[\w-]+\.css$/);
						expect(existsSync(join(theme, place, address))).toBe(true);
					}
				}
			}
		}
	});

	it('have the style that the address gives', async () => {
		const { placeOf } = await import('../src/lib/scoreboard-themes.js');
		expect([{}, { public: 'true' }, { public: false }, { video: true }, { public: true, video: 'true' }].map(placeOf)).toEqual(['css', 'css-public', 'css', 'css-video', 'css-video']);
		expect([{ grid: 'true' }, { grid: true, public: true }, { grid: true, video: true }, { grid: 'false' }].map(placeOf)).toEqual(['css-grid', 'css-public', 'css-video', 'css']);
		themes.createTheme('ours', 'owlcms');
		for (const place of places) expect(addresses('results-template', 'ours', place).colors).toMatch(`/local/css/ours/${place}/colors.css?v=`);
	});

	it('can be made by the user, as a copy with what it started from', async () => {
		expect(await sendThemes({ action: 'create', name: 'paPublic', theme: 'owlcms' })).toMatchObject({ success: true, name: 'paPublic' });
		const at = join(folder, 'paPublic');
		expect(readdirSync(at).sort()).toEqual(['AGENTS.md', 'CLAUDE.md', 'README.md', 'assets', 'css', 'css-grid', 'css-public', 'css-video', 'original']);
		for (const place of places) {
			expect(readdirSync(join(at, place))).toEqual(readdirSync(join(before, 'static/owlcms-board/owlcms', place)));
			for (const name of readdirSync(join(at, place))) {
				const copy = readFileSync(join(at, place, name), 'utf8');
				expect(copy).toBe(readFileSync(join(at, 'original', place, name), 'utf8'));
				// the logos are those of the theme, and a version would not change with the file
				expect(copy).not.toMatch(/Copied from OWLCMS|\.css\?v=|--board-logo|owlcms-board/);
				expect(await text(`paPublic/${place}`, name)).toBe(copy);
			}
		}
		expect(readFileSync(join(at, 'css/results.css'), 'utf8')).toMatch("url('../assets/logoLeft')");
		expect([themes.customThemes(), themes.missingSheets('paPublic')]).toEqual([['paPublic'], []]);
		// the last ones have the address of another one
		for (const name of ['papublic', 'Public', 'transparent', 'Grid', 'nogrid', 'OWLCMS', 'responsive', '', undefined, '../x', 'a.b', 'default', 'paPublic -']) expect((await sendThemes({ action: 'create', name, theme: 'owlcms' })).success).toBe(false);
		// a page of another site cannot send JSON
		expect((await sendThemes({ action: 'create', name: 'other', theme: 'owlcms' }, { headers: { 'content-type': 'text/plain' } })).status).toBe(415);
		expect(readdirSync(folder)).toEqual(['paPublic']);
	});

	it('can be made from another one of the user', async () => {
		themes.createTheme('paPublic', 'owlcms');
		write('paPublic/css-public/colors.css', '/* ours */');
		write('paPublic/assets/background.png', 'picture');
		expect(themes.createTheme('paTV', 'paPublic').success).toBe(true);
		const read = (path) => readFileSync(join(folder, path), 'utf8');
		expect([read('paTV/css-public/colors.css'), read('paTV/assets/background.png')]).toEqual(['/* ours */', 'picture']);
		expect(read('paTV/original/css-public/colors.css')).toBe(read('paPublic/original/css-public/colors.css'));
		expect(read('paTV/README.md')).toMatch(/^# paTV:/);
		expect(read('paTV/AGENTS.md')).toMatch(/^# Instructions for the theme paTV\n/);
	});

	it('say when the style sheets that they started from are no longer those of the tracker', () => {
		themes.createTheme('ours', 'owlcms');
		write('ours/css/colors.css', '/* changed by the user */');
		expect(themes.isFromOlderSheets('ours')).toBe(false);
		write('ours/original/css/colors.css', '/* of an older version */');
		expect(themes.isFromOlderSheets('ours')).toBe(true);
		// nothing says where this one comes from
		write('simple/css/colors.css', '');
		expect(themes.isFromOlderSheets('simple')).toBe(false);
	});

	it('say what they do not have, and that of OWLCMS is used for it', async () => {
		themes.createTheme('ours', 'owlcms');
		rmSync(join(folder, 'ours/css-video'), { recursive: true });
		rmSync(join(folder, 'ours/css/results.css'));
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toMatchObject([{ plugin: 'settings/themes/ours', message: expect.stringMatching(/: css\/results\.css, css-video$/) }]);
		const answer = await get('ours/css-video', 'colors.css');
		expect([answer.status, answer.headers.get('location')]).toEqual([307, expect.stringMatching(/^\/owlcms-board\/owlcms\/css-video\/colors\.css\?v=/)]);
		expect((await get('ours/css', 'results.css')).headers.get('location')).toMatch('/owlcms-board/owlcms/css/results.css');
		expect((await get('ours/css', 'bigtitle.css')).status).toBe(404);
	});

	it('leave the style sheets of a scoreboard, except on the video stream', async () => {
		await send('medals/owlcms', 'copyInstance', { instanceName: 'Hall' });
		writeFileSync(join(tracker, 'settings/medals/hall/files/colors.css'), '/* hall */');
		expect(addresses('resultsmedals-template', 'nogrid', 'css-video', 'medals/hall')).toBe(null);
		for (const place of ['css', 'css-grid', 'css-public']) {
			const own = addresses('resultsmedals-template', 'nogrid', place, 'medals/hall');
			expect(own.colors).toMatch('/local/medals/hall/files/colors.css?v=');
			expect(own.results).toMatch(`/owlcms-board/owlcms/${place}/results.css?v=`);
		}
		expect(addresses('resultsmedals-template', 'owlcms', 'css', 'medals/owlcms')).toBe(null);
	});

	it('are offered on the home page, with the settings of the boards', () => {
		write('paPublic/css/colors.css', '');
		const { options } = registry.getScoreboard('rankings/default').config;
		const offered = themes.withCustomThemes(options);
		expect(offered.find(({ key }) => key === 'theme').options).toEqual(['responsive', 'owlcms', 'paPublic']);
		expect(offered.find(({ key }) => key === 'fontSize').visibleWhen.theme).toContain('paPublic');
		expect(options.find(({ key }) => key === 'theme').options).not.toContain('paPublic');
	});

	it('can be the one of all the scoreboards, at their address without a theme', async () => {
		const plugins = ['start-order', 'lifting-order', 'rankings', 'multi-age-groups', 'start-list', 'medals', 'attempt-board'];
		const themesAt = () => [...new Set(plugins.map((plugin) => option(registry.pageType(plugin), 'theme').default))];
		const select = (theme) => sendThemes({ action: 'select', theme });
		write('paPublic/css/colors.css', '@import "../public/colors.css";');
		await registry.refreshDropins();
		for (const theme of ['paPublic', 'owlcms']) {
			expect((await select(theme)).success).toBe(true);
			expect([themes.selectedTheme(), themesAt()]).toEqual([theme, [theme]]);
		}
		await select('paPublic');
		// with the settings saved for it; the others keep their addresses
		await send('rankings/papublic', 'saveOptions', { showLeaders: true, theme: 'paPublic' });
		expect(option(registry.pageType('rankings'), 'showLeaders').default).toBe(true);
		for (const type of ['rankings/default', 'rankings/owlcms', 'celebrations']) expect(registry.pageType(type)).toBe(type);
		// the address can name another one
		expect(['owlcms', 'deleted', '', null].map((theme) => registry.pageType('rankings', theme))).toEqual(['rankings/owlcms', 'rankings/papublic', 'rankings/papublic', 'rankings/papublic']);
		expect(registry.pageType('rankings/papublic', 'owlcms')).toBe('rankings/papublic');
		for (const theme of ['unknown', '../x', 'responsive', undefined]) expect((await select(theme)).success).toBe(false);
		expect(themes.selectedTheme()).toBe('paPublic');
		// a file that cannot be read, or a theme that was deleted, is none
		rmSync(join(folder, 'paPublic'), { recursive: true });
		expect(themes.selectedTheme()).toBe('');
		expect(registry.pageType('rankings')).toBe('rankings/default');
		await select('owlcms');
		write('settings.json5', '{');
		expect(themes.selectedTheme()).toBe('');
		await select('');
		expect([themes.selectedTheme(), registry.pageType('rankings')]).toEqual(['', 'rankings/default']);
	});

	it('are named in an address without regard to capitals, and mobile is the one that adapts to the screen', async () => {
		const { buildOptions } = await import('../src/lib/server/build-options.js');
		write('paPublic/css/colors.css', '');
		await registry.refreshDropins();
		// the page, and the theme that it is drawn with
		const shown = (plugin, theme) => {
			const type = registry.pageType(plugin, theme);
			return [type, buildOptions({ scoreboard: registry.getScoreboard(type), url: new URL(`http://tracker.test/${plugin}?theme=${theme}`), registry }).theme];
		};
		for (const theme of ['mobile', 'Mobile', 'responsive', 'RESPONSIVE']) expect(shown('rankings', theme)).toEqual(['rankings/default', 'responsive']);
		for (const theme of ['owlcms', 'OWLCMS']) expect(shown('rankings', theme)).toEqual(['rankings/owlcms', 'owlcms']);
		for (const theme of ['paPublic', 'papublic', 'PAPUBLIC']) expect(shown('attempt-board', theme)).toEqual(['attempt-board/papublic', 'paPublic']);
		expect(shown('rankings/owlcms', 'Mobile')).toEqual(['rankings/owlcms', 'responsive']);
		expect(['constructor', '', null].map((theme) => themes.themeNamed(theme))).toEqual(['constructor', '', null]);
		// a theme of the user with this name is the one that is asked for
		write('mobile/css/colors.css', '');
		await registry.refreshDropins();
		expect(shown('rankings', 'Mobile')).toEqual(['rankings/mobile', 'mobile']);
		// another plugin can have themes of its own
		const scoreboard = { config: { options: [{ key: 'theme', type: 'select', options: ['OWLCMS'] }] } };
		expect(buildOptions({ scoreboard, url: new URL('http://tracker.test/other?theme=OWLCMS') }).theme).toBe('OWLCMS');
	});

	it('have a style for all the scoreboards, for their cards only', async () => {
		const select = (values) => sendThemes({ action: 'select', ...values });
		const { load } = await import('../src/routes/+page.server.js');
		const home = async () => {
			const url = new URL('http://tracker.test/');
			return load({ url, cookies: { get: () => undefined }, request: new Request(url), getClientAddress: () => '127.0.0.1' });
		};
		expect(await home()).toMatchObject({ selectedTheme: 'owlcms', selectedStyle: 'nogrid', styles: ['nogrid', 'grid', 'public', 'transparent'].map((value) => ({ value })) });
		expect((await select({ theme: 'owlcms', style: 'grid' })).success).toBe(true);
		const page = await home();
		expect(page).toMatchObject({ selectedTheme: 'owlcms', selectedStyle: 'grid' });
		expect(page.scoreboards.find(({ type }) => type === 'rankings/owlcms').config.subInstances.inAddress.grid).toEqual({ grid: 'true' });
		// not for the addresses without a style
		const { buildOptions } = await import('../src/lib/server/build-options.js');
		const { placeOf } = await import('../src/lib/scoreboard-themes.js');
		expect(placeOf(buildOptions({ scoreboard: registry.getScoreboard('medals/owlcms'), url: new URL('http://tracker.test/medals/owlcms?fop=A'), registry }))).toBe('css');
		// the style stays when only the theme changes, and must be one of OWLCMS
		write('paPublic/css/colors.css', '');
		await select({ theme: 'paPublic' });
		// the themes of the user have the styles too
		const { subInstancesOf } = await import('../src/lib/plugin-instances.js');
		const ours = (await home()).scoreboards.find(({ type }) => type === 'rankings/papublic');
		expect(subInstancesOf(ours, { theme: 'paPublic' })).toMatchObject({ key: 'style', label: 'Style' });
		expect([themes.selectedTheme(), themes.selectedStyle()]).toEqual(['paPublic', 'grid']);
		expect((await select({ theme: 'paPublic', style: 'other' })).success).toBe(false);
		await select({ theme: '' });
		expect(themes.selectedStyle()).toBe('');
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

	it('can have a title font in each place, which the page loads', async () => {
		themes.createTheme('paPublic', 'owlcms');
		const fontAt = (place) => addresses('results-template', 'paPublic', place).bigtitle;
		write('paPublic/css-public/bigtitle.css', '@font-face {}');
		expect(places.map(fontAt)).toEqual([undefined, undefined, expect.stringMatching(/^\/local\/css\/paPublic\/css-public\/bigtitle\.css\?v=/), undefined]);
		expect(await text('paPublic/css-public', 'bigtitle.css')).toBe('@font-face {}');
	});

	it('are offered for their assets only, to a plugin that says so', () => {
		write('paPublic/css/colors.css', '');
		write('assets only/assets/logoLeft.svg', '<svg/>');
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
			expect(config.standardInstance).toBeGreaterThan(registry.getScoreboard(registry.pageType(plugin)).config.standardInstance);
			expect(option(`${plugin}/papublic`, 'theme')).toMatchObject({ default: 'paPublic', hidden: true });
			expect(registry.getScoreboard(`${plugin}/assets-only`)).toBeUndefined();
			expect(existsSync(join(tracker, 'settings', plugin))).toBe(false);
		}
		expect(registry.getScoreboard('credentials/papublic')).toBeUndefined();
		// with the same options as those of OWLCMS
		expect(option('rankings/papublic', 'showCurrentAttempt')).toMatchObject({ type: 'select', default: 'auto' });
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
		await send('rankings/owlcms', 'copyInstance', { instanceName: 'paPublic', theme: 'paPublic', showLeaders: true });
		await send('medals/owlcms', 'copyInstance', { instanceName: 'paPublic', theme: 'owlcms' });
		expect(registry.getScoreboard('rankings/papublic').config.ofTheme).toBeUndefined();
		write('paPublic/css/colors.css', '');
		await registry.refreshDropins();
		expect(registry.getScoreboard('rankings/papublic').config.ofTheme).toBe(true);
		expect(option('rankings/papublic', 'showLeaders').default).toBe(true);
		expect(registry.getScoreboard('medals/papublic').config.ofTheme).toBeUndefined();
		expect(option('medals/papublic', 'theme').default).toBe('owlcms');
	});

	it('say when two have the same address', async () => {
		write('pa TV/css/colors.css', '');
		write('pa-TV/css/colors.css', '');
		write('default/css/colors.css', '');
		await registry.refreshDropins();
		expect(registry.getDropinProblems().map(({ plugin }) => plugin).sort()).toEqual(['settings/themes/default', 'settings/themes/default', 'settings/themes/pa TV', 'settings/themes/pa-TV', 'settings/themes/pa-TV']);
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
		expect(readFileSync(join(folder, 'README.md'), 'utf8')).toMatch('<name>/css-public/ has those of Public, for the room');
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
		for (const [theme, file] of [['paPublic/css', '../../x.css'], ['paPublic/original', 'colors.css'], ['paPublic/..', 'colors.css'], ['../css', 'colors.css'], ['deleted/css', 'colors.css'], ['owlcms/css', 'colors.css'], ['paPublic/css', 'none.css']]) expect((await get(theme, file)).status).toBe(404);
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
		for (const [theme, file] of [['paPublic', 'noLift'], ['paPublic', '../css/colors.css'], ['..', 'background'], ['deleted', 'goodLift']]) expect((await asset(theme, file))[0]).toBe(404);
		for (const address of ['assets/logoLeft.svg?v=1', 'css-public/colors.css']) expect(hasOwnRoute(`/local/css/paPublic/${address}`)).toBe(true);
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
		// or those that the boards come with
		expect(themeAsset('paPublic', 'logoRight')).toBe(join(before, 'static/owlcms-board/logos/right.png'));
		expect(themeAsset('paPublic', 'logoFooter')).toBe(null);
	});

	it('say how to change and to update them', () => {
		expect(themes.createTheme('Blue', 'owlcms').success).toBe(true);
		const [readme, agents, claude] = ['README.md', 'AGENTS.md', 'CLAUDE.md'].map((name) => readFileSync(join(folder, 'Blue', name), 'utf8'));
		// Claude does not read AGENTS.md, but what CLAUDE.md imports
		expect(claude).toBe('@AGENTS.md\n');
		expect(readme).toMatch('Update the theme Blue');
		for (const said of ['/rankings?grid=true', '/rankings?public=true', '/rankings?video=true', 'logoLeft, logoRight, logoMain', '/owlcms-board/owlcms/<folder>/<file>', 'original/<folder>/<file>']) expect(agents).toMatch(said);
	});

	it('come with a scoreboard that is downloaded', async () => {
		write('paPublic/css/colors.css', '/* ours */');
		write('paPublic/assets/logoLeft.svg', '<svg/>');
		write('paPublic/css-video/colors.css', '/* ours */');
		await send('rankings/owlcms', 'copyInstance', { instanceName: 'Hall', theme: 'paPublic' });
		const url = new URL('http://tracker.test/api/plugin-action?plugin=rankings/hall&action=downloadInstance');
		const answer = await actions.POST({ url, request: new Request(url, { method: 'POST' }) });
		const names = new AdmZip(Buffer.from(await answer.arrayBuffer())).getEntries().map(({ entryName }) => entryName);
		expect(names.sort()).toEqual(['rankings/hall/config-override.json5', 'themes/paPublic/assets/logoLeft.svg', 'themes/paPublic/css-video/colors.css', 'themes/paPublic/css/colors.css']);
	});
});
