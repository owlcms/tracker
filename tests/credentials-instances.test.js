import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import JSON5 from 'json5';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Vitest does not let its modules use the import of Node
vi.mock('../src/lib/server/native-import.js', () => ({ importFile: (address) => import(/* @vite-ignore */ address) }));

vi.mock('../src/lib/server/document-refresh.js', () => ({ refreshResourcesForDocuments: async () => {} }));

// a tracker of its own: the user's plugins and the cache are found from the current folder
const before = process.cwd();
const tracker = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-credentials-')));
process.chdir(tracker);
writeFileSync(join(tracker, 'package.json'), '{ "type": "module" }');

const STANDARD = ['Athletes_A4.xlsx', 'Coaches_A4.xlsx', 'TOs_A4.xlsx'];
const standardFile = (name) => readFileSync(join(before, 'src/plugins/documents/credentials/template', name));
const instances = join(tracker, 'settings/credentials');
const folder = join(instances, 'summer-cup');
const files = join(folder, 'files');
const settings = join(folder, 'config-override.json5');
const CUP = 'credentials/summer-cup';

let registry;
let loader;
let route;
let actions;
beforeAll(async () => {
	const { competitionHub } = await import('../src/lib/server/competition-hub.js');
	// there is no OWLCMS to ask for the flags, the logos and the pictures
	vi.spyOn(competitionHub, 'ensurePluginPreconditions').mockResolvedValue(true);
	vi.spyOn(competitionHub, 'getDatabaseState').mockImplementation(() => ({ competition: { name: 'Summer Cup' } }));
	loader = await import('../src/lib/server/plugin-loader.js');
	({ scoreboardRegistry: registry } = await import('../src/lib/server/scoreboard-registry.js'));
	route = await import('../src/routes/local/[...plugin]/files/[file]/+server.js');
	actions = await import('../src/routes/api/plugin-action/+server.js');
	await registry.initialize();
});
afterAll(() => {
	process.chdir(before);
	rmSync(tracker, { recursive: true, force: true });
});

const run = (type, action, options = {}) => registry.getScoreboard(type).handleAction({ action, options });
const get = (name, type = CUP) => route.GET({ params: { plugin: type, file: name }, request: new Request('http://localhost/'), getClientAddress: () => '127.0.0.1' });
const saved = (type, key) => registry.getScoreboard(type).config.options.find((option) => option.key === key).default;

/** an action as the home page sends it */
async function post(plugin, action, values = {}) {
	const url = new URL(`http://tracker.test/api/plugin-action?plugin=${encodeURIComponent(plugin)}&action=${action}`);
	return actions.POST({ url, request: new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) }) });
}
const send = async (...request) => (await post(...request)).json();

beforeEach(async () => {
	for (const name of ['plugins', 'settings']) rmSync(join(tracker, name), { recursive: true, force: true });
	await registry.refreshDropins();
	expect(await send('credentials', 'createInstance', { instanceName: 'Summer Cup' })).toMatchObject({ success: true, instance: CUP });
});

describe('a new competition', () => {
	it('has the files of the template, and the options of the plugin', () => {
		const core = registry.getScoreboard('credentials').config;
		const { config } = registry.getScoreboard(CUP);
		expect(registry.getDropinProblems()).toEqual([]);
		expect(core).toMatchObject({ name: 'Credentials', instances: true });
		expect(config).toMatchObject({ name: 'Summer Cup - Credentials', instanceName: 'Summer Cup', instanceOf: 'credentials', category: 'documents', requires: core.requires });
		expect(config.instances).toBeUndefined();
		expect(config.options).toEqual(core.options);
		expect(readdirSync(folder).sort()).toEqual(['config-override.json5', 'files']);
		expect(readdirSync(files).sort()).toEqual([...STANDARD, 'background.svg']);
		for (const name of [...STANDARD, 'background.svg']) expect(readFileSync(join(files, name))).toEqual(standardFile(name));
	});

	it('is never put over another one, and needs a name', async () => {
		writeFileSync(join(files, 'More.xlsx'), 'more');
		expect(await send('credentials', 'createInstance', { instanceName: 'SUMMER cup!' })).toMatchObject({ success: false, message: expect.stringContaining('already') });
		for (const instanceName of ['', '  ', '/../']) expect(await send('credentials', 'createInstance', { instanceName })).toMatchObject({ success: false, message: expect.any(String) });
		expect(await send('medal-count', 'createInstance', { instanceName: 'a' })).toMatchObject({ success: false });
		expect(readdirSync(files)).toContain('More.xlsx');
		expect(readdirSync(instances)).toEqual(['summer-cup']);
	});

	it('is the only one with a page', async () => {
		const { load } = await import('../src/routes/[...plugin=plugin]/+page.server.js');
		const open = (plugin) => load({ params: { plugin }, url: new URL(`http://localhost/${plugin}`) });
		expect(await open(CUP)).toMatchObject({ scoreboardType: CUP, scoreboardName: 'Summer Cup - Credentials', dropinPages: null, config: { delegateTo: 'documents/credentials' } });
		await expect(open('credentials')).rejects.toMatchObject({ status: 404 });
	});
});

describe('Save', () => {
	it('is for one competition, and keeps its name', async () => {
		await send('credentials', 'createInstance', { instanceName: 'Winter Cup' });
		expect((await send(CUP, 'saveOptions', { cutMarks: true, athletesName: 'araos' })).success).toBe(true);
		await registry.refreshDropins();
		expect([saved(CUP, 'cutMarks'), saved('credentials/winter-cup', 'cutMarks')]).toEqual([true, false]);
		expect(saved(CUP, 'athletesName')).toBe('araos');
		expect(registry.getScoreboard(CUP).config.instanceName).toBe('Summer Cup');
		expect(JSON5.parse(readFileSync(settings, 'utf8')).name).toBe('Summer Cup');

		// a field that was emptied
		await send(CUP, 'saveOptions', { athletesName: '' });
		expect([saved(CUP, 'athletesName'), saved(CUP, 'cutMarks')]).toEqual(['', true]);
	});
});

describe('Copy As New', () => {
	it('has the files and what is on the screen, and leaves the original as it is saved', async () => {
		await send(CUP, 'saveOptions', { cutMarks: true, athletesName: 'saved' });
		writeFileSync(join(files, 'More.xlsx'), 'more');
		const before = readFileSync(settings, 'utf8');

		const instanceName = 'Coupe "d\'été" $& 2027';
		expect(await send(CUP, 'copyInstance', { instanceName, athletesName: 'typed' })).toMatchObject({ success: true, instance: 'credentials/coupe-d-ete-2027' });
		const copy = 'credentials/coupe-d-ete-2027';
		expect(registry.getScoreboard(copy).config.instanceName).toBe(instanceName);
		expect([saved(copy, 'athletesName'), saved(copy, 'cutMarks'), saved(CUP, 'athletesName')]).toEqual(['typed', true, 'saved']);
		expect(readdirSync(join(instances, 'coupe-d-ete-2027/files'))).toContain('More.xlsx');
		expect(readFileSync(settings, 'utf8')).toBe(before);

		expect(await send(CUP, 'copyInstance', { instanceName })).toMatchObject({ success: false });
		expect(await send('credentials', 'copyInstance', { instanceName: 'x' })).toMatchObject({ success: false });
	});
});

describe('Delete', () => {
	it('removes the settings and the files of that competition only', async () => {
		await send(CUP, 'copyInstance', { instanceName: 'Winter Cup' });
		expect(await send(CUP, 'deleteInstance')).toMatchObject({ success: true });
		expect(readdirSync(instances)).toEqual(['winter-cup']);
		expect([CUP, 'credentials/winter-cup'].map((type) => Boolean(registry.getScoreboard(type)))).toEqual([false, true]);

		// the name can be used again, with the standard settings
		expect(await send('credentials', 'createInstance', { instanceName: 'Summer Cup' })).toMatchObject({ success: true, instance: CUP });
	});

	it('is refused for the plugin itself, for other plugins, and from a link', async () => {
		expect(await send('credentials', 'deleteInstance')).toMatchObject({ success: false });
		expect(await send('team-scoreboard', 'deleteInstance')).toMatchObject({ success: false });
		const link = new URL(`http://tracker.test/api/plugin-action?plugin=${encodeURIComponent(CUP)}&action=deleteInstance`);
		expect((await actions.GET({ url: link })).status).toBe(405);
		expect(existsSync(settings)).toBe(true);
	});

	it('deletes nothing when the folder cannot be renamed', async () => {
		const { deleteInstance } = await import('../src/lib/server/plugin-instances.js');
		expect(deleteInstance({ folder: join(instances, 'missing'), name: 'Missing' })).toMatchObject({ success: false });
		expect(readdirSync(instances)).toEqual(['summer-cup']);
	});
});

describe('Download', () => {
	it('gives a zip to unpack in the settings folder of another tracker', async () => {
		await send(CUP, 'saveOptions', { cutMarks: true });
		writeFileSync(join(files, 'More.xlsx'), 'more');
		const response = await post(CUP, 'downloadInstance');
		expect(response.headers.get('content-disposition')).toContain('credentials-summer-cup.zip');
		const zip = new AdmZip(Buffer.from(await response.arrayBuffer()));

		rmSync(join(tracker, 'settings'), { recursive: true });
		await registry.refreshDropins();
		expect(registry.getScoreboard(CUP)).toBeUndefined();
		zip.extractAllTo(join(tracker, 'settings'), true);
		await registry.refreshDropins();
		expect(registry.getScoreboard(CUP).config.instanceName).toBe('Summer Cup');
		expect(saved(CUP, 'cutMarks')).toBe(true);
		expect(readdirSync(files).sort()).toEqual([...STANDARD, 'More.xlsx', 'background.svg'].sort());
	});

	it('leaves the passwords out', async () => {
		const { instanceZip } = await import('../src/lib/server/plugin-instances.js');
		writeFileSync(settings, '{ name: "Summer Cup", options: [{ key: "secret", default: "x1", platforms: { A: "x2" } }, { key: "cutMarks", default: true }], platforms: { B: { secret: "x3" } } }');
		const zip = new AdmZip(instanceZip({ address: CUP, folder, name: 'Summer Cup' }, [{ key: 'secret', type: 'password', perPlatform: true }]));
		expect(JSON5.parse(zip.readAsText('credentials/summer-cup/config-override.json5'))).toEqual({ name: 'Summer Cup', options: [{ key: 'cutMarks', default: true }] });
	});
});

describe('the folder of the competitions', () => {
	it('is read again when it changes, without preparing any code', async () => {
		mkdirSync(join(instances, 'By hand/files'), { recursive: true });
		writeFileSync(join(instances, 'By hand/config.js'), 'throw new Error("never run");');
		writeFileSync(settings, '{ name: "Renamed", options: [] }');
		expect(await loader.refreshDropins()).toBe(false);
		await registry.refreshDropins();
		expect(registry.getScoreboard('credentials/By hand').config.instanceName).toBe('By hand');
		expect(registry.getScoreboard(CUP).config.instanceName).toBe('Renamed');
		expect(existsSync(join(tracker, 'cache/plugins'))).toBe(false);

		rmSync(join(instances, 'By hand'), { recursive: true });
		await registry.refreshDropins();
		expect(registry.getScoreboard('credentials/By hand')).toBeUndefined();
	});

	it('says what cannot be used, and keeps the others', async () => {
		await send('credentials', 'createInstance', { instanceName: 'Winter Cup' });
		mkdirSync(join(instances, 'v1.2'));
		writeFileSync(settings, '{ name: ');
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toEqual([
			expect.objectContaining({ plugin: 'settings/credentials/summer-cup', message: expect.stringContaining('config-override.json5') }),
			expect.objectContaining({ plugin: 'settings/credentials/v1.2', message: expect.stringContaining('dot') })
		]);
		expect([CUP, 'credentials/v1.2', 'credentials/winter-cup'].map((type) => Boolean(registry.getScoreboard(type)))).toEqual([false, false, true]);
	});

	it('gives names that can be in an address', async () => {
		const { instanceFolderName } = await import('../src/lib/server/plugin-instances.js');
		expect(["Coupe d'été 2026", '世界 2026', 'ガンバ', 'Кубок', ' ../x ', '...'].map(instanceFolderName))
			.toEqual(['coupe-d-ete-2026', '世界-2026', 'ガンバ', 'кубок', 'x', '']);
	});
});

describe('a config.js of the user for the plugin', () => {
	it('is used by all the competitions', async () => {
		mkdirSync(join(tracker, 'plugins/credentials'), { recursive: true });
		writeFileSync(join(tracker, 'plugins/credentials/config.js'), 'export default { name: "Badges", options: [{ key: "cutMarks", default: true }] };');
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toEqual([]);
		expect(registry.getScoreboard(CUP).config.name).toBe('Summer Cup - Badges');
		expect(saved(CUP, 'cutMarks')).toBe(true);
	});
});

describe('the files of a competition', () => {
	it('are the only ones it uses', () => {
		const print = { printAthletes: true, printCoaches: false, printOfficials: false, athletesTemplate: 'Athletes_A4.xlsx' };
		const data = () => registry.getScoreboard(CUP).dataHelper('*', print);
		expect(data()).toMatchObject({ status: 'ready', background: expect.stringContaining('data:image/svg+xml'), sections: [{ template: 'Athletes_A4.xlsx' }] });

		rmSync(join(files, 'background.svg'));
		rmSync(join(files, 'Athletes_A4.xlsx'));
		expect(data()).toMatchObject({ background: null, sections: [{ template: 'Coaches_A4.xlsx' }] });

		writeFileSync(join(files, 'background.JPG'), 'jpeg');
		expect(data().background).toBe(`data:image/jpeg;base64,${Buffer.from('jpeg').toString('base64')}`);

		rmSync(files, { recursive: true });
		expect(data()).toMatchObject({ status: 'error', message: expect.stringContaining(files) });
	});

	it('can be downloaded', async () => {
		const { optionChoices } = await send(CUP, 'listOptionFiles');
		expect(optionChoices.athletesTemplate.map(({ value }) => value)).toEqual(STANDARD);
		const download = await run(CUP, 'downloadTemplate', { templateOption: 'coachesTemplate', coachesTemplate: 'Coaches_A4.xlsx' });
		expect(download.filename).toBe('Coaches_A4.xlsx');
		expect(Buffer.from(download.buffer, 'base64')).toEqual(standardFile('Coaches_A4.xlsx'));
	});

	it('accept a template, and replace one only when confirmed', async () => {
		const upload = (options) => send(CUP, 'saveOptionFile', { uploadOption: 'athletesTemplate', ...options });
		const content = standardFile('TOs_A4.xlsx');
		const fileContent = content.toString('base64');
		const added = await upload({ fileName: 'My cards.xlsx', fileContent, overwrite: false });
		expect(added).toMatchObject({ success: true, fileName: 'My cards.xlsx', optionValues: { athletesTemplate: 'My cards.xlsx' } });
		expect(added.optionChoices.athletesTemplate.map(({ value }) => value)).toContain('My cards.xlsx');

		const replacing = { fileName: 'Athletes_A4.xlsx', fileContent };
		expect(await upload({ ...replacing, overwrite: false })).toMatchObject({ success: false, error: 'file_exists' });
		expect(readFileSync(join(files, 'Athletes_A4.xlsx'))).toEqual(standardFile('Athletes_A4.xlsx'));
		expect((await upload({ ...replacing, overwrite: true })).success).toBe(true);
		expect(readFileSync(join(files, 'Athletes_A4.xlsx'))).toEqual(content);
	});

	it('have a background that can be downloaded, and replaced when confirmed', async () => {
		const tab = async (type) => (await run(type, 'listUploads')).uploads.background;
		expect(registry.getScoreboard(CUP).config).toMatchObject({ uploadsLabel: 'Background', uploads: [{ key: 'background' }] });
		expect(await tab(CUP)).toMatchObject({ url: expect.stringContaining('data:image/svg+xml'), status: 'background.svg', canDownload: true, canUpload: true });
		const { buffer, filename } = await run(CUP, 'downloadUpload');
		expect([filename, Buffer.from(buffer, 'base64')]).toEqual(['background.svg', standardFile('background.svg')]);

		const upload = (options) => run(CUP, 'uploadFile', { fileName: 'Our logo.PNG', fileContent: Buffer.from('png').toString('base64'), ...options });
		const backgrounds = () => readdirSync(files).filter((name) => !name.endsWith('.xlsx'));
		expect(await upload({ overwrite: false })).toMatchObject({ success: false, error: 'file_exists', confirmMessage: expect.any(String) });
		expect(await upload({ fileName: 'a.html', overwrite: true })).toMatchObject({ success: false, message: expect.stringContaining('.svg') });
		expect(await upload({ fileContent: '', overwrite: true })).toMatchObject({ success: false });
		expect(backgrounds()).toEqual(['background.svg']);
		// of another type: the previous one is removed, because only one is used
		expect(await upload({ overwrite: true })).toMatchObject({ success: true, uploads: { background: { status: 'background.png' } } });
		expect(backgrounds()).toEqual(['background.png']);

		rmSync(join(files, 'background.png'));
		expect(await run(CUP, 'downloadUpload')).toMatchObject({ success: false, message: expect.any(String) });
		expect((await upload({ overwrite: false })).success).toBe(true);

		// put there by hand, with a type in capitals: another file on Linux, the same one on macOS and Windows
		rmSync(join(files, 'background.png'));
		writeFileSync(join(files, 'background.PNG'), 'previous');
		expect((await upload({ overwrite: true })).success).toBe(true);
		expect(backgrounds().map((name) => name.toLowerCase())).toEqual(['background.png']);
		expect(readFileSync(join(files, backgrounds()[0]), 'utf8')).toBe('png');
	});

	it.each([
		['not a template', 'a.xlsx', Buffer.from('text')], ['another type', 'a.html', Buffer.from('<p></p>')],
		['in another folder', '../a.xlsx', null], ['hidden', '.a.xlsx', null], ['a lock file', '~$a.xlsx', null], ['without a name', undefined, null]
	])('refuse a file that is %s', async (_, fileName, content) => {
		const fileContent = (content || standardFile('TOs_A4.xlsx')).toString('base64');
		expect(await send(CUP, 'saveOptionFile', { uploadOption: 'athletesTemplate', fileName, fileContent, overwrite: true })).toMatchObject({ success: false, message: expect.any(String) });
		expect(readdirSync(files).sort()).toEqual([...STANDARD, 'background.svg']);
		expect(readdirSync(folder).sort()).toEqual(['config-override.json5', 'files']);
	});

	it('give an address to their files, and to nothing else', async () => {
		mkdirSync(join(folder, 'private'), { recursive: true });
		writeFileSync(join(folder, 'private', 'list.txt'), 'secret');
		writeFileSync(join(files, 'My page.html'), '<p>page</p>');
		const page = await get('My page.html');
		expect(page.status).toBe(200);
		expect(await page.text()).toBe('<p>page</p>');
		expect(page.headers.get('content-type')).toContain('text/html');
		expect(page.headers.get('cache-control')).toBe('no-cache');
		for (const name of ['../private/list.txt', '../config-override.json5', '..\\config-override.json5', '.', '..', 'none.html']) expect((await get(name)).status, name).toBe(404);
		for (const type of ['credentials', 'credentials/none', 'none', '']) expect((await get('Athletes_A4.xlsx', type)).status).toBe(404);
	});
});

describe('the address of a file of a plugin', () => {
	it('is recognized, and is not one of the other local addresses', async () => {
		const { isPluginFileAddress } = await import('../src/lib/server/folders.js');
		for (const address of ['/local/cup-credentials/files/a.xlsx', '/local/cup/files/My%20page.html?v=1', '/local/credentials/cup/files/a.xlsx']) expect(isPluginFileAddress(address)).toBe(true);
		for (const address of ['/local/flags/CAN.svg', '/local/cup/private/a.txt', '/local/cup/files/', '/local/files/a.html', '/local/cup/files/x/a.html', '/local/a/b/c/files/a.html']) {
			expect(isPluginFileAddress(address)).toBe(false);
		}
	});

	it('goes to its route in production, after the files of the cache and of the pages folder', async () => {
		const { handle } = await import('../src/hooks.server.js');
		const answer = async (address) => (await handle({
			event: { url: new URL(address, 'http://localhost'), request: new Request(new URL(address, 'http://localhost')) }, resolve: () => new Response('route')
		})).text();
		mkdirSync(join(tracker, 'plugins/pages/cup/files'), { recursive: true });
		writeFileSync(join(tracker, 'plugins/pages/cup/files/a.html'), 'page');
		expect(await answer('/local/cup/files/a.html')).toBe('page');
		expect(await answer('/local/cup/files/b.html')).toBe('route');
		expect(await answer('/local/credentials/cup/files/b.html')).toBe('route');
		expect(await answer('/local/cup/private/b.html')).toBe('Not Found');
	});
});
