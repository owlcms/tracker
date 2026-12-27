import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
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
		put('plugins/meet/book/config-override.json5', '{ options: [] }');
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

describe('extensions in the plugins folder', () => {
	it('can extend a standard plugin under their own name', async () => {
		put('plugins/club/config.js', 'export default { name: "Our teams", delegateTo: "teams/team-scoreboard", options: [] };');
		await registry.refreshDropins();
		expect(registry.getScoreboard('club').config.name).toBe('Our teams');
		expect(registry.getScoreboard('club').dataHelper).toBeTypeOf('function');
		expect(registry.getDropinPages(registry.getScoreboard('club'))).toBeNull();
	});

	it('can extend another drop-in, and have its pages', async () => {
		put('plugins/meet/book/helpers.data.js', 'export const createHelpers = (_, { name }) => ({ getScoreboardData: () => name }); export default () => "book";');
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
		put(`plugins/${type}/helpers.data.js`, 'export const getScoreboardData = () => "mine"; export const createHelpers = (_, { name }) => ({ getScoreboardData: () => `mine for ${name}` });');
		put(`plugins/${type}/page.svelte`, '<p>mine</p>');
		put(`plugins/${type}/page-more.svelte`, '<p>more</p>');
		put(`plugins/${type}/config-override.json5`, '{ options: [{ key: "own", default: "saved" }] }');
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
