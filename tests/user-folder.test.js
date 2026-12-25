import { globSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// the tracker uses the plugins folder of the folder it runs in
const before = process.cwd();
const userFolder = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-user-')));
process.chdir(userFolder);
const plugins = join(userFolder, 'plugins');
mkdirSync(join(plugins, 'medal-count'), { recursive: true });
writeFileSync(join(plugins, 'medal-count/config-override.json5'), '{ options: [{ key: "language", default: "es" }] }');
writeFileSync(join(plugins, 'categories.json'), '{ "categories": ["documents", { "category": "video", "hidden": true }] }');

const { scoreboardRegistry } = await import('../src/lib/server/scoreboard-registry.js');
const { loadLandingPageCategories } = await import('../src/lib/server/landing-page-categories.js');
const { userPluginPath } = await import('../src/lib/server/folders.js');
const templates = await import('../src/plugins/documents/credentials/template-files.js');
await scoreboardRegistry.initialize();

afterAll(() => {
	process.chdir(before);
	rmSync(userFolder, { recursive: true, force: true });
});

describe('the user folder', () => {
	it('gives the saved settings', () => {
		const { options } = scoreboardRegistry.getScoreboard('medal-count').config;
		expect(options.find((option) => option.key === 'language').default).toBe('es');
	});

	it('receives the settings that are saved, at the path of the plugin', () => {
		const result = scoreboardRegistry.saveOptionDefaults('credentials', { cutMarks: true });
		expect(result).toMatchObject({ success: true, path: join(plugins, 'credentials/config-override.json5') });
		expect(readFileSync(result.path, 'utf8')).toContain('cutMarks');
	});

	it('has the name of each standard plugin, without the folder that groups them', () => {
		// OBS and the books are separate, and keep their folder
		const paths = globSync('src/plugins/**/config.js', { cwd: before }).map((file) => file.split(/[\\/]/).slice(2, -1).join('/'));
		const standard = paths.filter((path) => !/^(OBS|books|custom|experiments)\//.test(path));
		expect(standard.length).toBeGreaterThan(10);
		expect(standard.map(userPluginPath).filter((path) => path.includes('/'))).toEqual([]);
	});

	it('receives the standard templates at the start, and they are then the user\'s', () => {
		const file = join(plugins, 'credentials/templates/Athletes_A4.xlsx');
		expect(templates.listTemplates()).toEqual(['Athletes_A4.xlsx', 'Coaches_A4.xlsx', 'TOs_A4.xlsx']);
		expect(templates.templateFile('Athletes_A4.xlsx')).toBe(file);
		templates.saveTemplate('Athletes_A4.xlsx', Buffer.from('changed'));
		rmSync(join(plugins, 'credentials/templates/TOs_A4.xlsx'));
		templates.createTemplates();
		expect(readFileSync(file, 'utf8')).toBe('changed');
		expect(templates.listTemplates()).toEqual(['Athletes_A4.xlsx', 'Coaches_A4.xlsx']);
	});

	it('gives the background of the cards, when there is one', () => {
		const folder = join(plugins, 'credentials/templates');
		// the standard one came with the standard templates
		expect(readFileSync(join(folder, 'background.svg'), 'utf8')).toContain('<svg');
		rmSync(join(folder, 'background.svg'));
		expect(templates.readBackground()).toBeNull();
		writeFileSync(join(folder, 'background.JPG'), 'jpeg');
		expect(templates.readBackground()).toBe(`data:image/jpeg;base64,${Buffer.from('jpeg').toString('base64')}`);
		writeFileSync(join(folder, 'background.svg'), '<svg/>');
		expect(templates.readBackground()).toMatch(/^data:image\/svg\+xml;base64,/);
		expect(templates.listTemplates()).toEqual(['Athletes_A4.xlsx', 'Coaches_A4.xlsx']);
	});

	it('gives the sections of the home page', () => {
		expect(loadLandingPageCategories().map((section) => section.category)).toEqual(['documents']);
	});
});
