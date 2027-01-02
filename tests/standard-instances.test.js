import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, existsSync, symlinkSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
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
// the page at an address: what it is drawn with, or where it sends
const open = async (address) => {
	const { load } = await import('../src/routes/[...plugin=plugin]/+page.server.js');
	const url = new URL(address, 'http://tracker.test');
	return load({ params: { plugin: url.pathname.slice(1) }, url }).catch(({ status, location }) => ({ status, location }));
};
const home = async () => {
	const { load } = await import('../src/routes/+page.server.js');
	const url = new URL('http://tracker.test/');
	return load({ url, cookies: { get: () => undefined }, request: new Request(url), getClientAddress: () => '127.0.0.1' });
};
/** the theme and the style of a page, on a large and on a small screen */
const looksAt = async (address) => {
	const { options, smallScreenOptions = options } = await open(address);
	return [options, smallScreenOptions].map(({ theme, style }) => [theme, style].filter(Boolean).join('/'));
};
const PLUGINS = ['start-order', 'lifting-order', 'rankings', 'multi-age-groups', 'start-list', 'medals', 'attempt-board', 'session-views'];
const option = (type, key) => registry.getScoreboard(type).config.options.find((candidate) => candidate.key === key);

describe('the instances that come with a plugin', () => {
	it('are there without any settings: one for each of the standard scoreboards, with nothing pinned', () => {
		for (const plugin of PLUGINS) {
			expect([...registry.scoreboards.values()].filter(({ config }) => config.instanceOf === plugin).map(({ type }) => type)).toEqual([`${plugin}/default`]);
			for (const key of ['theme', 'style']) expect(option(`${plugin}/default`, key)).toMatchObject({ type: 'select', default: '' });
		}
		for (const plugin of PLUGINS.slice(0, 4)) {
			for (const key of ['showCurrentAttempt', 'showDecisionSection']) expect(option(`${plugin}/default`, key)).toMatchObject({ type: 'select', default: 'auto' });
		}
		expect(existsSync(settings)).toBe(false);
	});

	it('have the address of the plugin, with the theme and the style of all the scoreboards', async () => {
		const shown = async () => {
			const looks = await Promise.all(PLUGINS.map((plugin) => looksAt(`/${plugin}?fop=A`)));
			expect(new Set(looks.map(String)).size).toBe(1);
			return looks[0];
		};
		expect(await shown()).toEqual(['owlcms/nogrid', 'responsive']);
		for (const [theme, style, looks] of [['owlcms', 'public', ['owlcms/public', 'responsive']], ['responsive', 'grid', ['responsive', 'responsive']]]) {
			expect((await sendThemes({ action: 'select', theme, style })).success).toBe(true);
			expect(await shown()).toEqual(looks);
		}
		expect((await sendThemes({ action: 'select', theme: '' })).success).toBe(false);
		const { scoreboards, themesForAll } = await home();
		expect(themesForAll.map(({ value }) => value)).toEqual(['responsive', 'owlcms']);
		for (const plugin of PLUGINS) expect(scoreboards.find(({ type }) => type === `${plugin}/default`).address).toBe(plugin);
	});

	it('have the theme and the style of the address first, then those that are pinned, on all the screens', async () => {
		await sendThemes({ action: 'select', theme: 'owlcms', style: 'public' });
		for (const [address, looks] of Object.entries({
			'/rankings?theme=owlcms': ['owlcms/public', 'owlcms/public'], '/rankings?theme=mobile': ['responsive', 'responsive'], '/rankings?style=grid': ['owlcms/grid', 'owlcms/grid'],
			'/rankings?grid=true': ['owlcms/grid', 'owlcms/grid'], '/rankings?video=true': ['owlcms/transparent', 'owlcms/transparent'],
			// what does not exist is not asked for
			'/rankings?theme=deleted&style=other': ['owlcms/public', 'responsive']
		})) expect([address, await looksAt(address)]).toEqual([address, looks]);
		await send('rankings', 'copyInstance', { instanceName: 'Warmup', theme: 'owlcms', style: 'nogrid' });
		await send('rankings', 'copyInstance', { instanceName: 'Phones', theme: 'responsive', style: '' });
		await send('rankings', 'copyInstance', { instanceName: 'Style Only', theme: '', style: 'grid' });
		expect(await looksAt('/rankings/warmup')).toEqual(['owlcms/nogrid', 'owlcms/nogrid']);
		expect(await looksAt('/rankings/warmup?public=true')).toEqual(['owlcms/public', 'owlcms/public']);
		expect(await looksAt('/rankings/warmup?theme=mobile')).toEqual(['responsive', 'responsive']);
		expect(await looksAt('/rankings/phones')).toEqual(['responsive', 'responsive']);
		// that theme has no styles
		expect(await looksAt('/rankings/phones?style=transparent')).toEqual(['owlcms/transparent', 'owlcms/transparent']);
		expect(await looksAt('/rankings/style-only')).toEqual(['owlcms/grid', 'responsive']);
		// the others are as before
		expect(await looksAt('/rankings')).toEqual(['owlcms/public', 'responsive']);
		expect(await looksAt('/medals')).toEqual(['owlcms/public', 'responsive']);
	});

	it('give the boards the style as in the addresses of OWLCMS', async () => {
		const { placeOf } = await import('../src/lib/scoreboard-themes.js');
		const places = { nogrid: 'css', grid: 'css-grid', public: 'css-public', transparent: 'css-video' };
		for (const [style, place] of Object.entries(places)) {
			await sendThemes({ action: 'select', theme: 'owlcms', style });
			expect(placeOf((await open('/medals?fop=A')).options)).toBe(place);
			for (const [asked, other] of Object.entries(places)) expect(placeOf((await open(`/medals?fop=A&style=${asked}`)).options)).toBe(other);
		}
	});

	it('have the address of the plugin also to save their settings, and what is empty stays so', async () => {
		expect(registry.pageType('rankings')).toBe('rankings/default');
		for (const type of ['rankings/default', 'celebrations', 'credentials']) expect(registry.pageType(type)).toBe(type);
		await sendThemes({ action: 'select', theme: 'owlcms', style: 'public' });
		expect(await send('lifting-order', 'saveOptions', { showRecords: false, theme: '', style: '' })).toMatchObject({ success: true });
		expect(['showRecords', 'theme', 'style'].map((key) => option('lifting-order/default', key).default)).toEqual([false, '', '']);
		await sendThemes({ action: 'select', theme: 'owlcms', style: 'grid' });
		expect(await looksAt('/lifting-order')).toEqual(['owlcms/grid', 'responsive']);
		// and it can be pinned, then empty again
		await send('lifting-order', 'saveOptions', { theme: 'owlcms', style: 'nogrid' });
		expect(await looksAt('/lifting-order')).toEqual(['owlcms/nogrid', 'owlcms/nogrid']);
		await send('lifting-order', 'saveOptions', { theme: '', style: '' });
		expect(await looksAt('/lifting-order')).toEqual(['owlcms/grid', 'responsive']);
	});

	it('use the settings that were saved before there were themes', async () => {
		mkdirSync(join(settings, 'default'), { recursive: true });
		writeFileSync(join(settings, 'default/config-override.json5'), '{ "options": [{ "key": "language", "default": "fr" }] }');
		await registry.refreshDropins();
		expect(option('rankings/default', 'language').default).toBe('fr');
		expect(option('rankings/default', 'theme').default).toBe('');
		expect(registry.getDropinProblems()).toEqual([]);
	});

	it('cannot be deleted, nor have their names taken', async () => {
		expect((await send('rankings/default', 'deleteInstance')).success).toBe(false);
		for (const instanceName of ['Default', 'default', 'Default 2']) expect((await send('rankings', 'createInstance', { instanceName })).success).toBe(instanceName === 'Default 2');
		expect(registry.getScoreboard('rankings/default')).toBeDefined();
	});

	it('can be downloaded before anything is saved', async () => {
		const url = new URL('http://tracker.test/api/plugin-action?plugin=rankings/default&action=downloadInstance');
		const answer = await actions.POST({ url, request: new Request(url, { method: 'POST' }) });
		expect(answer.status).toBe(200);
		const names = new AdmZip(Buffer.from(await answer.arrayBuffer())).getEntries().map(({ entryName }) => entryName);
		expect(names).toContain('rankings/default/config-override.json5');
	});

	it('can be copied, with the theme that is pinned', async () => {
		expect(await send('rankings/default', 'copyInstance', { instanceName: 'Main Hall', theme: 'owlcms', showLeaders: true })).toMatchObject({ success: true });
		expect(readdirSync(settings)).toEqual(['main-hall']);
		expect(option('rankings/main-hall', 'theme').default).toBe('owlcms');
		expect(option('rankings/main-hall', 'showCurrentAttempt').default).toBe('auto');
		expect(option('rankings/main-hall', 'showLeaders').default).toBe(true);
		expect((await send('rankings/main-hall', 'deleteInstance')).success).toBe(true);
	});

	it('have a theme or a style at the addresses with the name of one', async () => {
		for (const [address, location] of Object.entries({
			'/rankings/public?fop=A': '/rankings?style=public&fop=A', '/rankings/nogrid': '/rankings?style=nogrid', '/attempt-board/owlcms?video=true': '/attempt-board?theme=owlcms&video=true',
			// what the address asks for wins
			'/rankings/public?style=grid': '/rankings?style=grid'
		})) expect(await open(address)).toEqual({ status: 307, location });
		// not for what has no themes
		expect(['credentials/public', 'rankings/default', 'rankings/unknown', 'unknown/public'].map((type) => registry.lookAddress(type))).toEqual([null, null, null, null]);
		// nor for one of the user
		await send('rankings/default', 'copyInstance', { instanceName: 'Public' });
		expect([registry.getScoreboard('rankings/public').config.instanceName, registry.lookAddress('rankings/public')]).toEqual(['Public', null]);
	});

	it('have others, made with + from the standard settings, which float too', async () => {
		await sendThemes({ action: 'select', theme: 'owlcms', style: 'public' });
		await send('lifting-order', 'saveOptions', { showRecords: false, theme: 'owlcms', style: 'grid' });
		for (const plugin of PLUGINS) {
			expect((await send(plugin, 'createInstance', { instanceName: 'Main Hall' })).success).toBe(true);
			expect(registry.getScoreboard(`${plugin}/main-hall`).config.instanceName).toBe('Main Hall');
			expect(await looksAt(`/${plugin}/main-hall`)).toEqual(['owlcms/public', 'responsive']);
		}
		// what is saved for Default is not copied
		expect(['showRecords', 'theme', 'style'].map((key) => option('lifting-order/main-hall', key).default)).toEqual([true, '', '']);
		expect(await looksAt('/lifting-order')).toEqual(['owlcms/grid', 'owlcms/grid']);
	});

});

describe('the home page', () => {
	it('has the versions of OWLCMS and of the tracker, and the name of the first settings in its language', async () => {
		const { competitionHub } = await import('../src/lib/server/competition-hub.js');
		const { version } = JSON.parse(readFileSync(join(before, 'package.json'), 'utf8'));
		// OWLCMS has not sent its database
		expect((await home()).versions).toEqual({ owlcms: null, tracker: version });
		const spies = [
			vi.spyOn(competitionHub, 'getDatabaseState').mockReturnValue({ config: { appVersion: '70.0.0-beta05' } }),
			vi.spyOn(competitionHub, 'getAvailableLocales').mockReturnValue(['en', 'fr']),
			vi.spyOn(competitionHub, 'getTranslations').mockImplementation(({ locale } = {}) => (locale === 'fr' ? { Default: 'Défaut' } : { Default: 'Default' }))
		];
		const { load } = await import('../src/routes/+page.server.js');
		const url = new URL('http://tracker.test/?lang=fr');
		const shown = await load({ url, cookies: { get: () => undefined }, request: new Request(url), getClientAddress: () => '127.0.0.1' });
		for (const spy of spies) spy.mockRestore();
		expect(shown.versions).toEqual({ owlcms: '70.0.0-beta05', tracker: version });
		expect(shown.scoreboards.find(({ type }) => type === 'rankings/default').instanceName).toBe('Défaut');
	});
});

describe('the language of a scoreboard', () => {
	it('is that of the person who looks when none is saved or asked for', async () => {
		const { competitionHub } = await import('../src/lib/server/competition-hub.js');
		const locales = vi.spyOn(competitionHub, 'getAvailableLocales').mockReturnValue(['en', 'fr', 'he']);
		const languageAt = async (address) => (await open(address)).options.language;
		expect(option('rankings/default', 'language').default).toBe('');
		expect([await languageAt('/rankings?fop=A'), await languageAt('/rankings?fop=A&lang=he')]).toEqual(['en', 'he']);
		// one that is saved stays, and an address wins
		await send('rankings', 'saveOptions', { language: 'fr' });
		expect([await languageAt('/rankings?fop=A'), await languageAt('/rankings?fop=A&lang=he')]).toEqual(['fr', 'he']);
		// blank again
		await send('rankings', 'saveOptions', { language: '' });
		expect(option('rankings/default', 'language').default).toBe('');
		locales.mockRestore();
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
			expect(addresses('results-template', 'owlcms', place, 'rankings/default')).toBe(null);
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
		for (const name of ['papublic', 'Public', 'transparent', 'Grid', 'nogrid', 'OWLCMS', 'responsive', 'Mobile', '', undefined, '../x', 'a.b']) expect((await sendThemes({ action: 'create', name, theme: 'owlcms' })).success).toBe(false);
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
		await send('medals/default', 'copyInstance', { instanceName: 'Hall' });
		writeFileSync(join(tracker, 'settings/medals/hall/files/colors.css'), '/* hall */');
		expect(addresses('resultsmedals-template', 'nogrid', 'css-video', 'medals/hall')).toBe(null);
		for (const place of ['css', 'css-grid', 'css-public']) {
			const own = addresses('resultsmedals-template', 'nogrid', place, 'medals/hall');
			expect(own.colors).toMatch('/local/medals/hall/files/colors.css?v=');
			expect(own.results).toMatch(`/owlcms-board/owlcms/${place}/results.css?v=`);
		}
		expect(addresses('resultsmedals-template', 'owlcms', 'css', 'medals/default')).toBe(null);
	});

	it('are offered on the home page, with the settings of the boards', () => {
		write('paPublic/css/colors.css', '');
		const { options } = registry.getScoreboard('rankings/default').config;
		const offered = themes.withCustomThemes(options);
		expect(offered.find(({ key }) => key === 'theme').options).toEqual(['', 'responsive', 'owlcms', 'paPublic']);
		expect(offered.find(({ key }) => key === 'fontSize').visibleWhen.theme).toContain('paPublic');
		expect(options.find(({ key }) => key === 'theme').options).not.toContain('paPublic');
	});

	it('can be the one of all the scoreboards', async () => {
		const select = (values) => sendThemes({ action: 'select', ...values });
		write('paPublic/css/colors.css', '@import "../public/colors.css";');
		await registry.refreshDropins();
		expect((await select({ theme: 'paPublic', style: 'grid' })).success).toBe(true);
		expect(await home()).toMatchObject({ selectedTheme: 'paPublic', selectedStyle: 'grid', styles: ['nogrid', 'grid', 'public', 'transparent'].map((value) => ({ value })) });
		for (const plugin of PLUGINS) expect(await looksAt(`/${plugin}`)).toEqual(['paPublic/grid', 'responsive']);
		for (const theme of ['unknown', '../x', 'nogrid', undefined]) expect((await select({ theme })).success).toBe(false);
		expect((await select({ theme: 'paPublic', style: 'other' })).success).toBe(false);
		expect([themes.selectedTheme(), themes.selectedStyle()]).toEqual(['paPublic', 'grid']);
		// the style stays when only the theme changes, also for the theme that has none
		await select({ theme: 'responsive' });
		expect(themes.selectedStyle()).toBe('grid');
		// an address with a style then has a theme with styles
		expect(await looksAt('/rankings?public=true')).toEqual(['owlcms/public', 'owlcms/public']);
		// a file that cannot be read, or a theme that was deleted, is none
		await select({ theme: 'paPublic' });
		await send('medals', 'saveOptions', { theme: 'paPublic', style: 'public' });
		rmSync(join(folder, 'paPublic'), { recursive: true });
		expect(themes.selectedTheme()).toBe('');
		expect([await looksAt('/rankings'), await looksAt('/medals')]).toEqual([['owlcms/grid', 'responsive'], ['owlcms/public', 'responsive']]);
		write('settings.json5', '{');
		expect(await looksAt('/rankings')).toEqual(['owlcms/nogrid', 'responsive']);
		// the file of an earlier version, with no theme
		write('settings.json5', '{ theme: "", style: "grid" }');
		expect(await looksAt('/rankings')).toEqual(['owlcms/grid', 'responsive']);
	});

	it('are named in an address without regard to capitals, and mobile is the one that adapts to the screen', async () => {
		const { buildOptions } = await import('../src/lib/server/build-options.js');
		write('paPublic/css/colors.css', '');
		await registry.refreshDropins();
		const themeAt = async (address) => (await open(address)).options.theme;
		for (const theme of ['mobile', 'Mobile', 'responsive', 'RESPONSIVE']) expect(await themeAt(`/rankings?theme=${theme}`)).toBe('responsive');
		for (const theme of ['owlcms', 'OWLCMS']) expect(await themeAt(`/rankings?theme=${theme}`)).toBe('owlcms');
		for (const theme of ['paPublic', 'papublic', 'PAPUBLIC']) expect(await themeAt(`/attempt-board?theme=${theme}`)).toBe('paPublic');
		expect(await open('/rankings/papublic')).toEqual({ status: 307, location: '/rankings?theme=paPublic' });
		expect(['constructor', '', null].map((theme) => themes.themeNamed(theme))).toEqual(['constructor', '', null]);
		// another plugin can have themes of its own
		const scoreboard = { config: { options: [{ key: 'theme', type: 'select', options: ['OWLCMS'] }] } };
		expect(buildOptions({ scoreboard, url: new URL('http://tracker.test/other?theme=OWLCMS'), forPage: true }).theme).toBe('OWLCMS');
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
		// a theme with assets only is for the scoreboards too, with the style sheets of OWLCMS
		expect(themes.customThemes()).toEqual(['paPublic']);
		expect(themes.missingSheets('paPublic')).toEqual([]);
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

	it('come with a scoreboard that is downloaded, pinned or not', async () => {
		write('paPublic/css/colors.css', '/* ours */');
		write('paPublic/assets/logoLeft.svg', '<svg/>');
		write('paPublic/css-video/colors.css', '/* ours */');
		const themeFiles = ['themes/paPublic/assets/logoLeft.svg', 'themes/paPublic/css-video/colors.css', 'themes/paPublic/css/colors.css'];
		const download = async (type) => {
			const url = new URL(`http://tracker.test/api/plugin-action?plugin=${type}&action=downloadInstance`);
			const answer = await actions.POST({ url, request: new Request(url, { method: 'POST' }) });
			return new AdmZip(Buffer.from(await answer.arrayBuffer())).getEntries().map(({ entryName }) => entryName).sort();
		};
		await send('rankings/default', 'copyInstance', { instanceName: 'Hall', theme: 'paPublic' });
		expect(await download('rankings/hall')).toEqual(['rankings/hall/config-override.json5', ...themeFiles]);
		expect(await download('rankings/default')).toEqual(['rankings/default/config-override.json5']);
		await sendThemes({ action: 'select', theme: 'paPublic' });
		expect(await download('rankings/default')).toEqual(['rankings/default/config-override.json5', ...themeFiles]);
	});
});

describe('a theme folder that is a link', () => {
	it('is a theme, and a link to nothing is not', async () => {
		const { customThemes } = await import('../src/lib/server/board-themes.js');
		const elsewhere = join(tracker, 'a competition', 'linked');
		mkdirSync(join(elsewhere, 'css'), { recursive: true });
		mkdirSync(join(tracker, 'settings/themes'), { recursive: true });
		symlinkSync(elsewhere, join(tracker, 'settings/themes/linked'), 'junction');
		symlinkSync(join(tracker, 'nowhere'), join(tracker, 'settings/themes/broken'), 'junction');
		expect(customThemes()).toEqual(['linked']);
	});
});
