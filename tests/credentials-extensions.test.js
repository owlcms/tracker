import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Vitest does not let its modules use the import of Node
vi.mock('../src/lib/server/native-import.js', () => ({ importFile: (address) => import(/* @vite-ignore */ address) }));

// a tracker of its own: the user's plugins and the cache are found from the current folder
const before = process.cwd();
const tracker = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-credentials-')));
process.chdir(tracker);
writeFileSync(join(tracker, 'package.json'), '{ "type": "module" }');

const STANDARD = ['Athletes_A4.xlsx', 'Coaches_A4.xlsx', 'TOs_A4.xlsx'];
const standardFile = (name) => readFileSync(join(before, 'src/plugins/documents/credentials-default/files', name));
const plugin = join(tracker, 'plugins/summer-cup-credentials');
const files = join(plugin, 'files');

let registry;
let loader;
let route;
let database = { competition: { name: 'Summer Cup' } };
beforeAll(async () => {
	const { competitionHub } = await import('../src/lib/server/competition-hub.js');
	vi.spyOn(competitionHub, 'getDatabaseState').mockImplementation(() => database);
	loader = await import('../src/lib/server/plugin-loader.js');
	({ scoreboardRegistry: registry } = await import('../src/lib/server/scoreboard-registry.js'));
	route = await import('../src/routes/local/[plugin]/files/[file]/+server.js');
	await registry.initialize();
});
afterAll(() => {
	process.chdir(before);
	rmSync(tracker, { recursive: true, force: true });
});

const run = (type, action, options = {}) => registry.getScoreboard(type).handleAction({ action, options });
const actionsOf = (type) => registry.getScoreboard(type).config.options.find(({ key }) => key === 'coachesTemplate').actions.map(({ action }) => action);
const get = (name, type = 'summer-cup-credentials') => route.GET({
	params: { plugin: type, file: name }, request: new Request('http://localhost/')
});

/** unpack the zip of an extension in the plugins folder, as the user does */
async function extract(type) {
	const result = await run(type, 'downloadAsPlugin');
	expect(result).toMatchObject({ success: true, binary: true, filename: 'summer-cup-credentials.zip' });
	const zip = new AdmZip(Buffer.from(result.buffer, 'base64'));
	rmSync(join(tracker, 'plugins'), { recursive: true, force: true });
	zip.extractAllTo(join(tracker, 'plugins'), true);
	await registry.refreshDropins();
	return zip.getEntries().map((entry) => entry.entryName).sort();
}

describe('the standard credentials', () => {
	it('have the options and the page of the core, which is hidden', () => {
		const { config } = registry.getScoreboard('credentials-default');
		const core = registry.getScoreboard('credentials-core').config;
		expect(core.hidden).toBe(true);
		expect(config.hidden).toBeUndefined();
		expect(config).toMatchObject({ name: 'Credentials (default)', category: 'documents', requires: core.requires, order: core.order });
		expect(config.options.map(({ key }) => key)).toEqual(core.options.map(({ key }) => key));
	});

	it('have templates that can be downloaded and not changed', async () => {
		expect(actionsOf('credentials-default')).toEqual(['downloadTemplate']);
		const { optionChoices } = await run('credentials-default', 'listChoices');
		expect(optionChoices.athletesTemplate.map(({ value }) => value)).toEqual(STANDARD);
		const download = await run('credentials-default', 'downloadTemplate', { templateOption: 'coachesTemplate', coachesTemplate: 'Coaches_A4.xlsx' });
		expect(download.filename).toBe('Coaches_A4.xlsx');
		expect(Buffer.from(download.buffer, 'base64')).toEqual(standardFile('Coaches_A4.xlsx'));

		const upload = { fileName: 'Athletes_A4.xlsx', fileContent: standardFile('TOs_A4.xlsx').toString('base64'), overwrite: true };
		expect(await run('credentials-default', 'uploadTemplate', upload)).toMatchObject({ success: false, message: expect.stringContaining('cannot be changed') });
		expect(await run('credentials-default', 'openTemplate')).toMatchObject({ success: false });
		expect(await run('credentials-default', 'uploadFile', { fileName: 'a.png', fileContent: 'cG5n', overwrite: true })).toMatchObject({ success: false });
		expect(existsSync(join(tracker, 'plugins/credentials-default'))).toBe(false);
	});
});

describe('the credentials of a meet', () => {
	beforeEach(async () => {
		expect(await extract('credentials-default')).toEqual([
			'summer-cup-credentials/config.js', ...[...STANDARD, 'background.svg'].map((name) => `summer-cup-credentials/files/${name}`)
		]);
	});

	it('are a copy of the standard ones, with their own name and address', () => {
		const scoreboard = registry.getScoreboard('summer-cup-credentials');
		expect(registry.getDropinProblems()).toEqual([]);
		expect(scoreboard.config).toMatchObject({ name: 'Summer Cup - Credentials', category: 'documents', requires: ['flags_zip', 'pictures_zip', 'logos_zip'] });
		expect(actionsOf('summer-cup-credentials')).toEqual(['downloadTemplate', 'openTemplate', 'uploadTemplate']);
		for (const name of [...STANDARD, 'background.svg']) expect(readFileSync(join(files, name))).toEqual(standardFile(name));
	});

	it('use only their own files', async () => {
		const print = { printAthletes: true, printCoaches: false, printOfficials: false, athletesTemplate: 'Athletes_A4.xlsx' };
		const data = (type) => registry.getScoreboard(type).dataHelper('*', print);
		expect(data('summer-cup-credentials')).toMatchObject({ status: 'ready', background: data('credentials-default').background, sections: [{ template: 'Athletes_A4.xlsx' }] });

		rmSync(join(files, 'background.svg'));
		rmSync(join(files, 'Athletes_A4.xlsx'));
		expect(data('summer-cup-credentials')).toMatchObject({ background: null, sections: [{ template: 'Coaches_A4.xlsx' }] });
		expect(data('credentials-default')).toMatchObject({ background: expect.stringContaining('data:image/svg+xml'), sections: [{ template: 'Athletes_A4.xlsx' }] });

		writeFileSync(join(files, 'background.JPG'), 'jpeg');
		expect(data('summer-cup-credentials').background).toBe(`data:image/jpeg;base64,${Buffer.from('jpeg').toString('base64')}`);

		rmSync(files, { recursive: true });
		expect(data('summer-cup-credentials')).toMatchObject({ status: 'error', message: expect.stringContaining(files) });
	});

	it('accept a template, and replace one only when confirmed', async () => {
		const upload = (options) => run('summer-cup-credentials', 'uploadTemplate', options);
		const content = standardFile('TOs_A4.xlsx');
		const fileContent = content.toString('base64');
		const added = await upload({ fileName: 'My cards.xlsx', fileContent, overwrite: false });
		expect(added.success).toBe(true);
		expect(added.optionChoices.athletesTemplate.map(({ value }) => value)).toContain('My cards.xlsx');

		const replacing = { fileName: 'Athletes_A4.xlsx', fileContent };
		expect(await upload({ ...replacing, overwrite: false })).toMatchObject({ success: false, error: 'file_exists' });
		expect(readFileSync(join(files, 'Athletes_A4.xlsx'))).toEqual(standardFile('Athletes_A4.xlsx'));
		expect((await upload({ ...replacing, overwrite: true })).success).toBe(true);
		expect(readFileSync(join(files, 'Athletes_A4.xlsx'))).toEqual(content);
	});

	it('have a background that can be downloaded, and replaced when confirmed', async () => {
		const tab = async (type) => (await run(type, 'listUploads')).uploads.background;
		expect(registry.getScoreboard('summer-cup-credentials').config).toMatchObject({ uploadsLabel: 'Background', uploads: [{ key: 'background' }] });
		expect(await tab('credentials-default')).toMatchObject({ url: expect.stringContaining('data:image/svg+xml'), canDownload: true, canUpload: false });
		expect(await tab('summer-cup-credentials')).toMatchObject({ status: 'background.svg', canDownload: true, canUpload: true });
		for (const type of ['credentials-default', 'summer-cup-credentials']) {
			const { buffer, filename } = await run(type, 'downloadUpload');
			expect([filename, Buffer.from(buffer, 'base64')]).toEqual(['background.svg', standardFile('background.svg')]);
		}

		const upload = (options) => run('summer-cup-credentials', 'uploadFile', { fileName: 'Our logo.PNG', fileContent: Buffer.from('png').toString('base64'), ...options });
		const backgrounds = () => readdirSync(files).filter((name) => !name.endsWith('.xlsx'));
		expect(await upload({ overwrite: false })).toMatchObject({ success: false, error: 'file_exists', confirmMessage: expect.any(String) });
		expect(await upload({ fileName: 'a.html', overwrite: true })).toMatchObject({ success: false, message: expect.stringContaining('.svg') });
		expect(await upload({ fileContent: '', overwrite: true })).toMatchObject({ success: false });
		expect(backgrounds()).toEqual(['background.svg']);
		// of another type: the previous one is removed, because only one is used
		expect(await upload({ overwrite: true })).toMatchObject({ success: true, uploads: { background: { status: 'background.png' } } });
		expect(backgrounds()).toEqual(['background.png']);

		rmSync(join(files, 'background.png'));
		expect(await run('summer-cup-credentials', 'downloadUpload')).toMatchObject({ success: false, message: expect.any(String) });
		expect((await upload({ overwrite: false })).success).toBe(true);
	});

	it.each([
		['not a template', 'a.xlsx', Buffer.from('text')], ['another type', 'a.html', Buffer.from('<p></p>')],
		['in another folder', '../a.xlsx', null], ['hidden', '.a.xlsx', null], ['a lock file', '~$a.xlsx', null], ['without a name', undefined, null]
	])('refuse a file that is %s', async (_, fileName, content) => {
		const fileContent = (content || standardFile('TOs_A4.xlsx')).toString('base64');
		expect(await run('summer-cup-credentials', 'uploadTemplate', { fileName, fileContent, overwrite: true })).toMatchObject({ success: false, message: expect.any(String) });
		expect(readdirSync(files).sort()).toEqual([...STANDARD, 'background.svg']);
		expect(readdirSync(plugin).sort()).toEqual(['config.js', 'files']);
	});

	it('have their own saved defaults, which are not in the copy', async () => {
		expect(registry.saveOptionDefaults('summer-cup-credentials', { cutMarks: true }).path).toBe(join(plugin, 'config-override.json5'));
		await registry.reloadScoreboard('summer-cup-credentials');
		const cutMarks = (type) => registry.getScoreboard(type).config.options.find(({ key }) => key === 'cutMarks').default;
		expect([cutMarks('summer-cup-credentials'), cutMarks('credentials-default')]).toEqual([true, false]);
		expect(await extract('summer-cup-credentials')).not.toContain('summer-cup-credentials/config-override.json5');
	});

	it('are copied with their changes', async () => {
		writeFileSync(join(plugin, 'config.js'), 'export default { name: "Changed", delegateTo: "documents/credentials-core" };');
		writeFileSync(join(files, 'More.xlsx'), 'more');
		await registry.refreshDropins();
		expect(await extract('summer-cup-credentials')).toContain('summer-cup-credentials/files/More.xlsx');
		expect(registry.getScoreboard('summer-cup-credentials').config.name).toBe('Changed');
	});

	it('can be copied to a new plugin for another meet', async () => {
		writeFileSync(join(plugin, 'config.js'), `export default { name: 'It\\'s "ours"', delegateTo: "documents/credentials-core", options: [{ key: 'cutMarks', name: 'x', default: true }] };`);
		writeFileSync(join(files, 'More.xlsx'), 'more');
		await registry.refreshDropins();
		expect(registry.getScoreboard('summer-cup-credentials').config.name).toBe('It\'s "ours"');

		const meetName = 'Coupe "d\'été" $& 2027';
		expect(await run('summer-cup-credentials', 'copyAsPlugin', { meetName })).toMatchObject({ success: true, refreshData: true });
		await registry.refreshDropins();
		expect(registry.getDropinProblems()).toEqual([]);
		const copy = registry.getScoreboard('coupe-d-ete-2027-credentials').config;
		expect(copy.name).toBe(`${meetName} - Credentials`);
		expect(copy.options.find(({ key }) => key === 'cutMarks')).toMatchObject({ name: 'x', default: true });
		expect(readdirSync(join(tracker, 'plugins/coupe-d-ete-2027-credentials/files'))).toContain('More.xlsx');
	});

	it('are created by the tracker, but never replaced', async () => {
		rmSync(join(tracker, 'plugins'), { recursive: true });
		expect((await run('credentials-default', 'copyAsPlugin', { meetName: ' ' })).success).toBe(true);
		await registry.refreshDropins();
		expect(registry.getScoreboard('summer-cup-credentials').config.name).toBe('Summer Cup - Credentials');
		expect(readdirSync(files).sort()).toEqual([...STANDARD, 'background.svg']);

		writeFileSync(join(files, 'More.xlsx'), 'more');
		expect(await run('credentials-default', 'copyAsPlugin', { meetName: 'Summer Cup' })).toMatchObject({ success: false, message: expect.stringContaining('already') });
		expect(readdirSync(files)).toContain('More.xlsx');
		expect(readdirSync(join(tracker, 'plugins'))).toEqual(['summer-cup-credentials']);
	});

	it('are not prepared again when a file changes', async () => {
		const version = () => readFileSync(join(tracker, 'cache/plugins/summer-cup-credentials/current.txt'), 'utf8');
		const first = version();
		writeFileSync(join(files, 'screen.js'), 'not a plugin file');
		mkdirSync(join(plugin, 'private'), { recursive: true });
		writeFileSync(join(plugin, 'private', 'list.js'), 'not a plugin file');
		expect(await loader.refreshDropins()).toBe(false);
		expect(version()).toBe(first);
	});

	it('give an address to their files, and to nothing else', async () => {
		mkdirSync(join(plugin, 'private'), { recursive: true });
		writeFileSync(join(plugin, 'private', 'list.txt'), 'secret');
		writeFileSync(join(files, 'My page.html'), '<p>page</p>');
		const page = await get('My page.html');
		expect(page.status).toBe(200);
		expect(await page.text()).toBe('<p>page</p>');
		expect(page.headers.get('content-type')).toContain('text/html');
		expect(page.headers.get('cache-control')).toBe('no-cache');
		for (const name of ['../private/list.txt', '../config.js', '..\\config.js', '.', '..', 'none.html']) expect((await get(name)).status, name).toBe(404);
		// the files of the standard extension are in the build
		expect((await get('Athletes_A4.xlsx', 'credentials-default')).status).toBe(404);
		expect((await get('Athletes_A4.xlsx', 'none')).status).toBe(404);
	});
});

describe('the address of a file of a plugin', () => {
	it('is recognized, and is not one of the other local addresses', async () => {
		const { isPluginFileAddress } = await import('../src/lib/server/folders.js');
		for (const address of ['/local/cup-credentials/files/a.xlsx', '/local/cup/files/My%20page.html?v=1']) expect(isPluginFileAddress(address)).toBe(true);
		for (const address of ['/local/flags/CAN.svg', '/local/cup/private/a.txt', '/local/cup/files/', '/local/files/a.html', '/local/cup/files/x/a.html']) {
			expect(isPluginFileAddress(address)).toBe(false);
		}
	});

	it('goes to its route in production, after the files of the cache and of the pages folder', async () => {
		const { handle } = await import('../src/hooks.server.js');
		const answer = async (address) => (await handle({
			event: { url: new URL(address, 'http://localhost') }, resolve: () => new Response('route')
		})).text();
		mkdirSync(join(tracker, 'plugins/pages/cup/files'), { recursive: true });
		writeFileSync(join(tracker, 'plugins/pages/cup/files/a.html'), 'page');
		expect(await answer('/local/cup/files/a.html')).toBe('page');
		expect(await answer('/local/cup/files/b.html')).toBe('route');
		expect(await answer('/local/cup/private/b.html')).toBe('Not Found');
	});

	it('uses the name of the competition for the folder of an extension', async () => {
		const { extensionFolderName } = await import('../src/lib/server/plugin-files.js');
		expect(extensionFolderName("Coupe d'été 2026", 'credentials')).toBe('coupe-d-ete-2026-credentials');
		for (const name of ['', undefined, '世界']) expect(extensionFolderName(name, 'credentials')).toBe('my-competition-credentials');
	});
});
