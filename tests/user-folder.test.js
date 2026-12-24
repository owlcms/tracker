import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// the tracker uses the plugins folder of the folder it runs in
const before = process.cwd();
const userFolder = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-user-')));
process.chdir(userFolder);
const plugins = join(userFolder, 'plugins');
mkdirSync(join(plugins, 'documents/medal-count'), { recursive: true });
writeFileSync(join(plugins, 'documents/medal-count/config-override.json5'), '{ options: [{ key: "language", default: "es" }] }');
writeFileSync(join(plugins, 'categories.json'), '{ "categories": ["documents", { "category": "video", "hidden": true }] }');

const { scoreboardRegistry } = await import('../src/lib/server/scoreboard-registry.js');
const { loadLandingPageCategories } = await import('../src/lib/server/landing-page-categories.js');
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
		expect(result).toMatchObject({ success: true, path: join(plugins, 'documents/credentials/config-override.json5') });
		expect(readFileSync(result.path, 'utf8')).toContain('cutMarks');
	});

	it('receives the templates, which replace the standard ones with the same name', () => {
		const standard = templates.templateFile('Athletes_A4.xlsx');
		expect(standard.startsWith(userFolder)).toBe(false);
		templates.saveTemplate('Athletes_A4.xlsx', Buffer.from('changed'));
		expect(templates.templateFile('Athletes_A4.xlsx')).toBe(join(plugins, 'documents/credentials/templates/Athletes_A4.xlsx'));
	});

	it('gives the sections of the home page', () => {
		expect(loadLandingPageCategories().map((section) => section.category)).toEqual(['documents']);
	});
});
