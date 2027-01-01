import { existsSync, globSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Vitest does not let its modules use the import of Node
vi.mock('../src/lib/server/native-import.js', () => ({ importFile: (address) => import(/* @vite-ignore */ address) }));

// a tracker of its own: the user's plugins, the cache and the files given to the drop-ins are found from the current folder
const tracker = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-dropins-')));
const before = process.cwd();
process.chdir(tracker);

const put = (file, text) => {
	mkdirSync(dirname(join(tracker, file)), { recursive: true });
	writeFileSync(join(tracker, file), text);
};
const remove = (file) => rmSync(join(tracker, file), { recursive: true, force: true });

put('package.json', '{ "type": "module" }');
put('build/lib/server/shared.js', 'export const shared = "from the tracker";');

let registry;
let loader;
beforeAll(async () => {
	loader = await import('../src/lib/server/plugin-loader.js');
	({ scoreboardRegistry: registry } = await import('../src/lib/server/scoreboard-registry.js'));
	await registry.initialize();
});
beforeEach(async () => {
	remove('plugins');
	remove('settings');
	put('plugins/meet/lib/words.js', 'export const word = "first";');
	put('plugins/meet/book/config.js', 'export default { name: "Meet book", category: "documents", options: [] };');
	put('plugins/meet/book/helpers.data.js', `
		import { shared } from '$lib/server/shared.js';
		import { word } from '../lib/words.js';
		import text from './note.txt?raw';
		export const getScoreboardData = () => ({ shared, word, text, address: import.meta.url });`);
	put('plugins/meet/book/note.txt', 'a note');
	put('plugins/meet/book/page.svelte', '<script>import Part from "./Part.svelte"; export let data;</script><Part word={data.word} />');
	put('plugins/meet/book/Part.svelte', '<script>export let word;</script><p>{word}</p><style>p { color: red; }</style>');
	await registry.refreshDropins();
});
afterAll(() => {
	process.chdir(before);
	rmSync(tracker, { recursive: true, force: true });
});

const book = () => registry.getScoreboard('book');
const page = () => readFileSync(loader.dropinClientFile(`${registry.getDropinPages(book()).replace('/plugins/', '')}/page.svelte.js`), 'utf8');

describe('a drop-in plugin as source', () => {
	it('uses the files of the tracker and its own, and knows where it is', () => {
		expect(book().config.name).toBe('Meet book');
		expect(book().dataHelper()).toEqual({
			shared: 'from the tracker', word: 'first', text: 'a note',
			address: expect.stringMatching(/\/plugins\/meet\/book\/helpers\.data\.js$/)
		});
	});

	it('has its pages translated, with the Svelte of the tracker', () => {
		expect(page()).toContain('"/plugin-runtime/svelte/internal/client.js"');
		expect(page()).toContain('"./Part.svelte.js"');
	});

	it('is used as soon as a file changes, but not when a setting is saved', async () => {
		const address = registry.getDropinPages(book());
		put('settings/book/default/config-override.json5', '{ options: [] }');
		await registry.refreshDropins();
		expect(registry.getDropinPages(book())).toBe(address);
		put('plugins/meet/lib/words.js', 'export const word = "changed";');
		await registry.refreshDropins();
		expect(book().dataHelper().word).toBe('changed');
	});

	it.each([
		['a page', 'book/Part.svelte', '<p>\n{#if }</p>', 'meet/book/Part.svelte line 2: '],
		['a helper', 'lib/words.js', 'export const word =\n= 1;', 'meet/lib/words.js line 2: '],
		['a missing file', 'book/page.svelte', '<script>import X from "./X.svelte";</script>', "meet/book/page.svelte: cannot find './X.svelte'"],
		['a missing part of the tracker', 'lib/words.js', 'import x from "$lib/server/none.js"; export const word = x;', "'$lib/server/none.js' is not provided"],
		['a helper that does not start', 'lib/words.js', 'throw new Error("not today");', 'meet/book/helpers.data.js: not today']
	])('keeps the previous version after an error in %s, says where it is, and recovers', async (_, file, text, message) => {
		const original = readFileSync(join(tracker, 'plugins/meet', file), 'utf8');
		put(`plugins/meet/${file}`, text);
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toEqual([{ plugin: 'meet', message: expect.stringContaining(message), previousInUse: true }]);
		expect(book().dataHelper().word).toBe('first');
		expect(page()).toContain('Part.svelte.js');
		put(`plugins/meet/${file}`, original);
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toEqual([]);
	});

	it('is used by a registry that is created after the plugins were read, as the live reload does', async () => {
		const reloaded = new registry.constructor();
		await reloaded.initialize();
		expect(reloaded.getScoreboard('book')?.config.name).toBe('Meet book');
	});

	it('is removed with its folder', async () => {
		remove('plugins/meet');
		await registry.refreshDropins();
		expect(book()).toBeUndefined();
	});

	it('gives only its prepared pages to the browsers', () => {
		const version = registry.getDropinPages(book()).split('/')[3];
		expect(loader.dropinClientFile(`meet/${version}/../server/book/config.js`)).toBeNull();
		expect(loader.dropinClientFile(`meet/${version}/../../../../package.json`)).toBeNull();
		expect(loader.dropinClientFile('meet/book/config.js')).toBeNull();
	});
});

/** the files of a folder, with their contents and the time of their last change */
const contentsOf = (folder) => Object.fromEntries(globSync('**/*', { cwd: join(tracker, folder) }).sort().map((file) => {
	const path = join(tracker, folder, file);
	const { mtimeMs } = statSync(path);
	return [file, statSync(path).isDirectory() ? mtimeMs : [mtimeMs, readFileSync(path, 'utf8')]];
}));

async function post(plugin, action, body = {}) {
	const { POST } = await import('../src/routes/api/plugin-action/+server.js');
	const url = new URL(`http://localhost/api/plugin-action?plugin=${encodeURIComponent(plugin)}&action=${action}`);
	return POST({ url, request: new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
}
const send = async (...request) => (await post(...request)).json();

describe('the answers kept for the pages of a platform', () => {
	const answer = async () => {
		const { GET } = await import('../src/routes/api/scoreboard/+server.js');
		const url = new URL('http://localhost/api/scoreboard?type=board&fop=A');
		return (await (await GET({ url, request: new Request(url) })).json()).data;
	};
	const helpers = (word) => put('plugins/board/helpers.data.js', `export const getScoreboardData = () => ({ word: '${word}', count: ++globalThis.boardCalls });`);

	beforeEach(async () => {
		globalThis.boardCalls = 0;
		put('plugins/board/config.js', 'export default { name: "Board", options: [] };');
		helpers('first');
		await registry.refreshDropins();
	});

	it('are used until the plugin changes', async () => {
		expect(await answer()).toEqual({ word: 'first', count: 1 });
		await registry.refreshDropins();
		expect(await answer()).toEqual({ word: 'first', count: 1 });
		helpers('changed');
		await registry.refreshDropins();
		expect(await answer()).toEqual({ word: 'changed', count: 2 });
	});

	it('are forgotten on a refresh', async () => {
		expect((await answer()).count).toBe(1);
		const { POST } = await import('../src/routes/api/refresh/+server.js');
		expect((await POST({ url: new URL('http://localhost/api/refresh') })).status).toBe(200);
		expect((await answer()).count).toBe(2);
	});
});

describe('the instance given to the functions of a plugin', () => {
	const options = '[{ key: "logo", type: "text", default: "" }]';
	const locations = (address, path, name = '') => ({
		name, address, folder: join(tracker, 'settings', path), settingsFile: join(tracker, 'settings', path, 'config-override.json5'),
		filesFolder: join(tracker, 'settings', path, 'files'), filesUrl: `/local/${address.split('/').map(encodeURIComponent).join('/')}/files`
	});

	it('has all the locations, and config.js as it is written and with the saved settings', async () => {
		put('build/lib/server/plugin-files.js', `export * from ${JSON.stringify(join(before, 'src/lib/server/plugin-files.js'))};`);
		put('plugins/meet/book/config.js', `export default { name: "Meet book", options: ${options} };`);
		put('plugins/meet/book/helpers.data.js', `
			import { savePluginFile } from '$lib/server/plugin-files.js';
			export const getScoreboardData = (fopName, options, { instance }) => ({ fopName, options, instance });
			export const getAsset = ({ name, instance }) => ({ name, instance });
			export const handleAction = ({ action, options, instance }) => (action === 'save'
				? savePluginFile({ instance, fileName: options.fileName, content: Buffer.from('png'), accept: '.png' }) : { instance });`);
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toEqual([]);
		const { instance } = book().dataHelper('A', { x: 1 });
		expect(instance).toEqual({ ...locations('book', 'book/default'), pluginFolder: join(tracker, 'plugins/meet/book'), originalConfig: expect.any(Object), config: expect.any(Object) });
		expect(book().dataHelper('A', { x: 1 })).toMatchObject({ fopName: 'A', options: { x: 1 } });
		expect(book().getAsset({ name: 'a' })).toEqual({ name: 'a', instance });
		expect((await book().handleAction({ action: 'other' })).instance).toBe(instance);
		// it cannot be given by a request
		expect((await book().handleAction({ action: 'other', instance: 'forged' })).instance).toBe(instance);

		expect(book().handleAction({ action: 'save', options: { fileName: 'logo.png' } }).success).toBe(true);
		const { GET } = await import('../src/routes/local/[...plugin]/files/[file]/+server.js');
		const answer = await GET({ params: { plugin: 'book', file: 'logo.png' }, request: new Request(`http://localhost${instance.filesUrl}/logo.png`) });
		expect([answer.status, await answer.text()]).toEqual([200, 'png']);

		expect(registry.saveOptionDefaults('book', { logo: 'logo.png' }).path).toBe(instance.settingsFile);
		await registry.reloadScoreboard('book');
		const saved = book().dataHelper().instance;
		expect([saved.originalConfig.options[0].default, saved.config.options[0].default]).toEqual(['', 'logo.png']);
	});

	it('is that of the extension, not of the plugin that has the code', async () => {
		put('plugins/meet/book/helpers.data.js', 'export const createHelpers = (_, { instance }) => ({ getScoreboardData: () => instance }); export default () => "book";');
		put('plugins/a variant/config.js', 'export default { name: "Variant", delegateTo: "meet/book", options: [] };');
		await registry.refreshDropins();
		expect(registry.getScoreboard('a variant').dataHelper()).toMatchObject({ ...locations('a variant', 'a variant/default'), pluginFolder: join(tracker, 'plugins/a variant') });
	});

	it('can offer the active championships as choices', async () => {
		put('plugins/meet/book/config.js', 'export default { name: "Meet book", options: [{ key: "championships", type: "multiselect", options: "dynamic:championships", default: "" }] };');
		await registry.refreshDropins();
		const { load: home } = await import('../src/routes/+page.server.js');
		const { competitionHub } = await import('$lib/server/competition-hub.js');
		const ageGroup = (championshipName, active = true) => ({ championshipName, active });
		const state = vi.spyOn(competitionHub, 'getDatabaseState').mockReturnValue({ ageGroups: [ageGroup('U15'), ageGroup('Senior'), ageGroup('U15'), ageGroup('Masters', false)] });
		const page = await home({ url: new URL('http://localhost/'), cookies: { get: () => undefined }, request: new Request('http://localhost/'), getClientAddress: () => '127.0.0.1' });
		state.mockRestore();
		expect(page.scoreboards.find((scoreboard) => scoreboard.type === 'book').options[0].options).toEqual(['U15', 'Senior']);
	});

	it('is not sent to the browser', async () => {
		put('plugins/meet/book/config.js', 'export default { name: "Meet book", options: [] };');
		put('plugins/meet/book/helpers.data.js', 'export const getScoreboardData = () => ({ word: "one" });');
		await registry.refreshDropins();
		const { load } = await import('../src/routes/[...plugin=plugin]/+page.server.js');
		const { load: home } = await import('../src/routes/+page.server.js');
		const pages = [await load({ params: { plugin: 'book' }, url: new URL('http://localhost/book?fop=A') }), await home({ url: new URL('http://localhost/'), cookies: { get: () => undefined }, request: new Request('http://localhost/'), getClientAddress: () => '127.0.0.1' })];
		for (const page of pages) expect(JSON.stringify(page)).not.toContain(JSON.stringify(tracker).slice(1, -1));
	});
});

describe('a plugin with instances', () => {
	const PNG = btoa('png');
	const upload = (plugin, body = {}) => send(plugin, 'saveOptionFile', { uploadOption: 'logo', fileName: 'Our logo.png', fileContent: PNG, overwrite: false, ...body });
	const titles = (type) => registry.getScoreboard(type).dataHelper('A', {});

	beforeEach(async () => {
		put('plugins/vMix/config.js', `export default { name: 'vMix titles', instances: true, options: [
			{ key: 'title', type: 'text', default: 'None' }, { key: 'key', type: 'password', default: '' },
			{ key: 'logo', type: 'select', default: '', options: [''], upload: { accept: '.svg,.png' } },
			{ key: 'background', type: 'select', default: '', options: [''], upload: { accept: '.svg,.png', saveAs: 'background' } }] };`);
		put('plugins/vMix/helpers.data.js', `
			const line = (instance) => instance.name + ' in ' + instance.address;
			export function getScoreboardData(fopName, options, { instance }) { return { line: line(instance), files: instance.filesUrl }; }
			export function checkUpload({ key, fileName, content, instance }) { return content.includes('bad') ? fileName + ' refused by ' + key + ' of ' + instance.name : null; }`);
		put('plugins/vMix/page.svelte', '<p>titles</p>');
		put('plugins/vMix/template/standard.svg', '<svg/>');
		await registry.refreshDropins();
		for (const instanceName of ['VWF1 Meet', 'VWF2 Meet']) expect((await send('vMix', 'createInstance', { instanceName })).success).toBe(true);
	});

	it('has the settings and the files of each apart, with nothing to do in the plugin', async () => {
		expect(registry.getDropinProblems()).toEqual([]);
		expect(['vMix/vwf1-meet', 'vMix/vwf2-meet'].map(titles)).toEqual([
			{ line: 'VWF1 Meet in vMix/vwf1-meet', files: '/local/vMix/vwf1-meet/files' }, { line: 'VWF2 Meet in vMix/vwf2-meet', files: '/local/vMix/vwf2-meet/files' }
		]);
		await upload('vMix/vwf1-meet');
		await send('vMix/vwf1-meet', 'saveOptions', { title: 'Snatch' });
		const files = (name) => readdirSync(join(tracker, 'settings/vMix', name, 'files')).sort();
		expect([files('vwf1-meet'), files('vwf2-meet')]).toEqual([['Our logo.png', 'standard.svg'], ['standard.svg']]);
		const titleOf = (type) => registry.getScoreboard(type).config.options[0].default;
		expect([titleOf('vMix/vwf1-meet'), titleOf('vMix/vwf2-meet')]).toEqual(['Snatch', 'None']);
	});

	it('has no page, settings nor files of its own', async () => {
		expect(registry.getScoreboard('vMix')).toMatchObject({ dataHelper: null, instance: null });
		expect((await send('vMix', 'saveOptions', { title: 'x' })).success).toBe(false);
		expect((await upload('vMix')).success).toBe(false);
	});

	it('is never written to', async () => {
		const before = contentsOf('plugins');
		await upload('vMix/vwf1-meet');
		await send('vMix/vwf1-meet', 'saveOptions', { title: 'Snatch', key: 'secret' });
		await send('vMix/vwf1-meet', 'copyInstance', { instanceName: 'VWF3 Meet' });
		await send('vMix/vwf2-meet', 'deleteInstance');
		expect(readdirSync(join(tracker, 'settings/vMix')).sort()).toEqual(['vwf1-meet', 'vwf3-meet']);
		expect(contentsOf('plugins')).toEqual(before);
	});

	it('copies the settings of the platforms with Copy As New, and the copy does not change with the original', async () => {
		put('plugins/vMix/config.js', `export default { name: 'vMix titles', instances: true, options: [
			{ key: 'title', type: 'text', default: 'None' }, { key: 'host', type: 'text', default: '', perPlatform: true }] };`);
		await registry.refreshDropins();
		const hosts = (type) => registry.getScoreboard(type).config.options.find(({ key }) => key === 'host').platforms;
		registry.saveOptionDefaults('vMix/vwf1-meet', { host: '10.0.0.1' }, 'A');
		registry.saveOptionDefaults('vMix/vwf1-meet', { host: '10.0.0.2' }, 'B');
		await send('vMix/vwf1-meet', 'copyInstance', { instanceName: 'VWF3 Meet' });
		registry.saveOptionDefaults('vMix/vwf1-meet', { host: '10.0.0.9' }, 'A');
		await registry.refreshDropins();
		expect(hosts('vMix/vwf3-meet')).toEqual({ A: '10.0.0.1', B: '10.0.0.2' });
		expect(hosts('vMix/vwf1-meet')).toEqual({ A: '10.0.0.9', B: '10.0.0.2' });
	});

	it('can refuse a file for what is in it', async () => {
		expect(await upload('vMix/vwf2-meet', { fileContent: btoa('bad') })).toEqual({ success: false, message: 'Our logo.png refused by logo of VWF2 Meet' });
		// the rules of config.js come first
		expect((await upload('vMix/vwf2-meet', { fileContent: btoa('bad'), fileName: 'a.html' })).message).toContain('.svg, .png');
	});

	it('can have a file that is always the same one, whatever its type', async () => {
		const background = (body) => upload('vMix/vwf1-meet', { uploadOption: 'background', ...body });
		const files = () => readdirSync(join(tracker, 'settings/vMix/vwf1-meet/files')).sort();
		expect(await background()).toMatchObject({ success: true, fileName: 'background.png', optionValues: { background: 'background.png' } });
		expect(await background({ fileName: 'x.SVG' })).toMatchObject({ success: false, error: 'file_exists', confirmMessage: 'Replace background.png?' });
		expect(files()).toEqual(['background.png', 'standard.svg']);
		expect(await background({ fileName: 'x.SVG', overwrite: true })).toMatchObject({ success: true, fileName: 'background.svg' });
		expect(files()).toEqual(['background.svg', 'standard.svg']);
		expect((await send('vMix/vwf1-meet', 'listOptionFiles')).optionChoices.background.map(({ value }) => value)).toEqual(['', 'background.svg']);
	});

	it('keeps what is saved when a new version of the plugin replaces it', async () => {
		await send('vMix/vwf1-meet', 'saveOptions', { title: 'Snatch' });
		remove('plugins/vMix');
		await registry.refreshDropins();
		expect(registry.getScoreboard('vMix/vwf1-meet')).toBeUndefined();
		put('plugins/vMix/config.js', "export default { name: 'New titles', instances: true, options: [{ key: 'title', type: 'text', default: 'None' }] };");
		put('plugins/vMix/helpers.data.js', 'export const getScoreboardData = () => "new";');
		await registry.refreshDropins();
		expect(registry.getScoreboard('vMix/vwf1-meet').config).toMatchObject({ name: 'VWF1 Meet - New titles', options: [{ default: 'Snatch' }] });
	});
});

describe('a plugin with a single instance', () => {
	it('starts with the files of its template, once', async () => {
		put('plugins/automedals/config.js', 'export default { name: "Auto Medals", delegateTo: "teams/team-scoreboard", options: [{ key: "language", type: "text", default: "en" }] };');
		await registry.refreshDropins();
		expect(existsSync(join(tracker, 'settings/automedals'))).toBe(false);
		put('plugins/automedals/template/logo.svg', '<svg/>');
		await registry.refreshDropins();
		const files = join(tracker, 'settings/automedals/default/files');
		expect(readdirSync(files)).toEqual(['logo.svg']);
		rmSync(join(files, 'logo.svg'));
		put('plugins/automedals/template/logo.svg', '<svg></svg>');
		await registry.refreshDropins();
		expect(readdirSync(files)).toEqual([]);
	});
});

describe('an option with an upload', () => {
	const files = join(tracker, 'settings/board/default/files');
	const run = (action, body = {}, plugin = 'board') => send(plugin, action, body);
	const upload = (body, plugin) => run('saveOptionFile', { uploadOption: 'logo', fileName: 'a.PNG', fileContent: btoa('png'), overwrite: false, ...body }, plugin);

	beforeEach(async () => {
		put('plugins/board/config.js', `export default { name: 'Board', pages: [{ key: 'more', component: 'page-more.svelte' }], options: [
			{ key: 'logo', type: 'select', default: '', options: [''], upload: { accept: '.svg, .png', maxFileBytes: 5 } },
			{ key: 'videos', type: 'ordered-list', default: '[]', upload: { accept: '.mp4' } }, { key: 'plain', type: 'select', options: ['x'] }] };`);
		await registry.refreshDropins();
	});

	it('needs nothing else from the plugin', async () => {
		expect((await run('listOptionFiles')).optionChoices).toEqual({ logo: [{ value: '', label: 'None' }], videos: [] });
		expect(await upload()).toMatchObject({
			success: true, fileName: 'a.PNG', optionValues: { logo: 'a.PNG' }, optionChoices: { logo: [{ value: '', label: 'None' }, { value: 'a.PNG', label: 'a.PNG' }], videos: [] }
		});
		expect(readFileSync(join(files, 'a.PNG'), 'utf8')).toBe('png');
		const { GET } = await import('../src/routes/local/[...plugin]/files/[file]/+server.js');
		for (const plugin of ['board', 'board/more']) {
			expect((await GET({ params: { plugin, file: 'a.PNG' }, request: new Request('http://localhost/'), getClientAddress: () => '127.0.0.1' })).status, plugin).toBe(200);
		}
	});

	it('adds the file to a list', async () => {
		expect((await upload({ uploadOption: 'videos', fileName: 'b.mp4', videos: '["a.mp4"]' })).optionValues).toEqual({ videos: '["a.mp4","b.mp4"]' });
	});

	it('is refused by the server too, whatever the browser sends', async () => {
		expect(await upload({ fileName: 'a.html' })).toMatchObject({ success: false, message: expect.stringContaining('.svg, .png') });
		expect(await upload({ fileContent: btoa('123456') })).toMatchObject({ success: false, message: expect.stringContaining('maximum 5 bytes') });
		for (const fileName of ['../a.png', '.a.png', undefined]) expect((await upload({ fileName })).success, fileName).toBe(false);
		for (const uploadOption of ['plain', 'none', undefined]) expect((await upload({ uploadOption })).success, uploadOption).toBe(false);
		expect((await upload({}, 'medal-count')).success).toBe(false);
		expect(existsSync(files)).toBe(false);
	});

	it('replaces a file only when it is confirmed, and never from a link', async () => {
		await upload();
		expect(await upload({ fileContent: btoa('new') })).toMatchObject({ success: false, error: 'file_exists' });
		const { GET } = await import('../src/routes/api/plugin-action/+server.js');
		expect((await GET({ url: new URL(`http://localhost/?plugin=board&action=saveOptionFile&uploadOption=logo&fileName=a.PNG&fileContent=${btoa('new')}&overwrite=true`) })).status).toBe(405);
		expect(readFileSync(join(files, 'a.PNG'), 'utf8')).toBe('png');
		expect((await upload({ fileContent: btoa('new'), overwrite: true })).success).toBe(true);
		expect(readFileSync(join(files, 'a.PNG'), 'utf8')).toBe('new');
	});
});

describe('extensions in the plugins folder', () => {
	it('can extend a standard plugin under their own name', async () => {
		put('plugins/club/config.js', 'export default { name: "Our teams", delegateTo: "teams/team-scoreboard", options: [] };');
		await registry.refreshDropins();
		expect(registry.getScoreboard('club').config.name).toBe('Our teams');
		expect(registry.getScoreboard('club').dataHelper).toBeTypeOf('function');
		expect(registry.getDropinPages(registry.getScoreboard('club'))).toBeNull();
	});

	it('have the additional pages of their base under their own name, and the last one has the short address', async () => {
		put('plugins/results/config.js', "export default { name: 'Results', pages: [{ key: 'details', component: 'page-details.svelte' }], options: [] };");
		put('plugins/results/helpers.data.js', 'export const createHelpers = () => ({ getScoreboardData: () => ({}) }); export const getScoreboardData = () => ({});');
		put('plugins/z-results/config.js', "export default { name: 'Our results', delegateTo: 'results', options: [] };");
		await registry.refreshDropins();
		for (const type of ['results', 'z-results']) {
			expect(registry.getScoreboard(`${type}/details`)).toMatchObject({ parentType: type, isSubPage: true, config: { pageComponent: 'page-details.svelte' } });
		}
		expect(registry.getScoreboard('details').parentType).toBe('z-results');
	});

	it('have the button that exports the team results, with their own scores', async () => {
		put('plugins/club/config.js', 'export default { name: "Our teams", delegateTo: "teams/team-scoreboard", options: [] };');
		await registry.refreshDropins();
		const { config, handleAction } = registry.getScoreboard('club');
		expect(config.modalActions).toEqual([expect.objectContaining({ action: 'exportResults', download: true })]);
		expect(handleAction).toBeTypeOf('function');
	});

	it('can extend another drop-in, and have its pages', async () => {
		put('plugins/meet/book/helpers.data.js', 'export const createHelpers = (_, { instance }) => ({ getScoreboardData: () => instance.address }); export default () => "book";');
		put('plugins/a-variant/config.js', 'export default { name: "Variant", delegateTo: "meet/book", options: [] };');
		await registry.refreshDropins();
		expect(registry.getScoreboard('a-variant').dataHelper()).toBe('a-variant');
		expect(registry.getDropinPages(registry.getScoreboard('a-variant'))).toBe(registry.getDropinPages(book()));
	});

	it('can change a standard plugin under its name, until they are removed', async () => {
		const medals = () => registry.getScoreboard('medal-count').config;
		const { name, options } = medals();
		put('plugins/medal-count/config.js', 'export default { name: "Medals", options: [{ key: "language", default: "es" }] };');
		await registry.refreshDropins();
		expect(medals().name).toBe('Medals');
		expect(medals().options).toHaveLength(options.length);
		expect(medals().options.find((option) => option.key === 'language')).toEqual({ ...options.find((option) => option.key === 'language'), default: 'es' });
		remove('plugins/medal-count');
		await registry.refreshDropins();
		expect(medals().name).toBe(name);
	});

	it.each([['medal-count', 'documents/medal-count'], ['celebrations', 'celebrations']])('replace the standard plugin %s, until they are removed', async (type, standardPath) => {
		const standard = registry.getScoreboard(type);
		put(`plugins/${type}/config.js`, 'export default { name: "Mine", options: [{ key: "own", type: "text", default: "" }], pages: [{ key: "more", component: "page-more" }] };');
		put(`plugins/${type}/helpers.data.js`, 'export const getScoreboardData = () => "mine"; export const createHelpers = (_, { instance }) => ({ getScoreboardData: () => `mine for ${instance.address}` });');
		put(`plugins/${type}/page.svelte`, '<p>mine</p>');
		put(`plugins/${type}/page-more.svelte`, '<p>more</p>');
		put(`settings/${type}/default/config-override.json5`, '{ options: [{ key: "own", default: "saved" }] }');
		put('plugins/a-variant/config.js', `export default { name: "Variant", delegateTo: "${standardPath}", options: [] };`);
		await registry.refreshDropins();
		const mine = registry.getScoreboard(type);
		expect(registry.getDropinProblems()).toEqual([]);
		expect(mine.config.options).toEqual([expect.objectContaining({ key: 'own', default: 'saved' })]);
		expect(mine.dataHelper()).toBe('mine');
		expect(registry.getDropinPages(mine)).toMatch(new RegExp(`^/plugins/${type}/`));
		expect(registry.getAllScoreboards().filter(({ folderName }) => folderName === type).every(({ runtimePaths }) => runtimePaths?.dropin)).toBe(true);
		expect(registry.getScoreboard('a-variant').dataHelper()).toBe('mine for a-variant');
		expect(registry.getDropinPages(registry.getScoreboard('a-variant'))).toBe(registry.getDropinPages(mine));

		remove(`plugins/${type}`);
		await registry.refreshDropins();
		expect(registry.getScoreboard(type).config.name).toBe(standard.config.name);
		expect(registry.getDropinPages(registry.getScoreboard(type))).toBeNull();
		// these standard plugins cannot be extended
		expect(registry.getScoreboard('a-variant')).toBeUndefined();
	});

	it.each([
		['the name of another plugin', 'plugins/mine/medal-count/config.js', 'export default { name: "x", options: [] };', 'mine/medal-count', 'already used by documents/medal-count'],
		['a plugin to extend that is not there', 'plugins/lost/config.js', 'export default { name: "x", delegateTo: "none/such", options: [] };', 'lost', 'none/such, which is not installed']
	])('are refused with %s', async (_, file, text, plugin, message) => {
		put(file, text);
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toEqual([{ plugin, message: expect.stringContaining(message), previousInUse: false }]);
		expect(registry.getScoreboard('medal-count').pluginPath).toBe('documents/medal-count');
	});
});
