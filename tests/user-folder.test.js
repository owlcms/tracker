import { globSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// the tracker uses the plugins folder of the folder it runs in
const before = process.cwd();
const userFolder = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-user-')));
process.chdir(userFolder);
const plugins = join(userFolder, 'plugins');
const instances = join(userFolder, 'instances');
mkdirSync(plugins);
mkdirSync(join(instances, 'medal-count/default'), { recursive: true });
writeFileSync(join(instances, 'medal-count/default/config-override.json5'), '{ options: [{ key: "language", default: "es" }] }');
writeFileSync(join(plugins, 'categories.json'), '{ "categories": ["documents", { "category": "video", "hidden": true }] }');

const { scoreboardRegistry } = await import('../src/lib/server/scoreboard-registry.js');
const { loadLandingPageCategories } = await import('../src/lib/server/landing-page-categories.js');
const { userPluginPath } = await import('../src/lib/server/folders.js');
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

	it('receives the settings that are saved, under the name of the plugin', () => {
		const result = scoreboardRegistry.saveOptionDefaults('team-scoreboard', { language: 'fr' });
		expect(result).toMatchObject({ success: true, path: join(instances, 'team-scoreboard/default/config-override.json5') });
		expect(readFileSync(result.path, 'utf8')).toContain('language');
	});

	it('has the name of each standard plugin, without the folder that groups them', () => {
		// OBS and the books are separate, and keep their folder
		const paths = globSync('src/plugins/**/config.js', { cwd: before }).map((file) => file.split(/[\\/]/).slice(2, -1).join('/'));
		const standard = paths.filter((path) => !/^(OBS|books|custom|experiments)\//.test(path));
		expect(standard.length).toBeGreaterThan(10);
		expect(standard.map(userPluginPath).filter((path) => path.includes('/'))).toEqual([]);
	});

	it('receives nothing but what the user saves', () => {
		expect(readdirSync(instances).sort()).toEqual(['medal-count', 'team-scoreboard']);
		expect(readdirSync(plugins)).toEqual(['categories.json']);
	});

	it('gives the sections of the home page', () => {
		expect(loadLandingPageCategories().map((section) => section.category)).toEqual(['documents']);
	});
});
