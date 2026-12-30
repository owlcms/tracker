import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import JSON5 from 'json5';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';

// The sample plugins of docs/examples work as they are, once copied to plugins/.

// Vitest does not let its modules use the import of Node
vi.mock('../src/lib/server/native-import.js', () => ({ importFile: (address) => import(/* @vite-ignore */ address) }));

const before = process.cwd();
const tracker = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-examples-')));
process.chdir(tracker);
const put = (file, text) => {
	mkdirSync(dirname(join(tracker, file)), { recursive: true });
	writeFileSync(join(tracker, file), text);
};
put('package.json', '{ "type": "module" }');
for (const file of ['competition-hub.js', 'timer-decision-helpers.js']) {
	put(`build/lib/server/${file}`, `export * from ${JSON.stringify(join(before, 'src/lib/server', file))};`);
}
cpSync(join(before, 'docs/examples'), join(tracker, 'plugins'), { recursive: true });

let registry;
let hub;
beforeAll(async () => {
	({ competitionHub: hub } = await import('../src/lib/server/competition-hub.js'));
	({ scoreboardRegistry: registry } = await import('../src/lib/server/scoreboard-registry.js'));
	await registry.initialize();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => {
	process.chdir(before);
	rmSync(tracker, { recursive: true, force: true });
});

it('are prepared without an error', () => {
	expect(registry.getDropinProblems()).toEqual([]);
});

it('competition-name and current-athlete have a background color', () => {
	for (const [type, fopRequired] of [['competition-name', false], ['current-athlete', true]]) {
		expect(registry.getScoreboard(type).config).toMatchObject({ fopRequired, options: [{ key: 'backgroundColor', type: 'color' }] });
	}
});

it('competition-name shows the name of the competition, and nothing until OWLCMS connects', async () => {
	const database = vi.spyOn(hub, 'getDatabaseState').mockReturnValue(null);
	expect(await registry.processData('competition-name', '*')).toEqual({ competitionName: '' });
	database.mockReturnValue({ competition: { name: 'Summer Cup' } });
	expect(await registry.processData('competition-name', '*')).toEqual({ competitionName: 'Summer Cup' });
});

it('current-athlete shows the athlete of its platform, and nothing during a break', async () => {
	const modes = { A: 'CURRENT_ATHLETE', B: 'INTERRUPTION' };
	vi.spyOn(hub, 'getFopUpdate').mockImplementation(({ fopName }) => (modes[fopName] ? { mode: modes[fopName] } : null));
	vi.spyOn(hub, 'getCurrentAthlete').mockImplementation(({ fopName }) => ({ fullName: `Athlete ${fopName}`, teamName: 'FIN', total: 100 }));
	expect(await registry.processData('current-athlete', 'A')).toEqual({ athlete: { name: 'Athlete A', team: 'FIN' } });
	for (const fopName of ['B', 'C']) expect(await registry.processData('current-athlete', fopName)).toEqual({ athlete: null });
});

it('clock has the font for all the platforms, and the colors for each platform', () => {
	const { fopRequired, options } = registry.getScoreboard('clock').config;
	expect(fopRequired).toBe(true);
	expect(options.filter((option) => !option.perPlatform).map((option) => option.key)).toEqual(['fontName', 'digitSize']);
	expect(options.filter((option) => option.perPlatform).map((option) => option.key)).toEqual(['digitColor', 'backgroundColor']);
});

it('clock shows the time of the athlete, the time of the break, and nothing between sessions', async () => {
	const updates = {
		A: { fopState: 'TIME_RUNNING', mode: 'CURRENT_ATHLETE', athleteTimerEventType: 'SetTime', athleteMillisRemaining: 60000 },
		B: { fopState: 'BREAK', mode: 'LIFT_COUNTDOWN', breakTimerEventType: 'BreakStarted', breakMillisRemaining: 600000, breakStartTimeMillis: Date.now() }
	};
	vi.spyOn(hub, 'getFopUpdate').mockImplementation(({ fopName }) => updates[fopName] ?? null);
	const shown = async (fopName) => (await registry.processData('clock', fopName)).displayMode;
	expect(await shown('A')).toBe('athlete');
	expect(await shown('B')).toBe('break');
	expect(await shown('C')).toBe('none');
});

it('clock is shown as it is in docs/plugins/clock-folder.md', () => {
	const read = (file) => readFileSync(join(before, 'docs', file), 'utf8').replaceAll('\r\n', '\n');
	const page = read('plugins/clock-folder.md');
	const blocks = [...page.matchAll(/```(?:javascript|svelte)\n([\s\S]*?)\n```/g)].map((match) => match[1]);
	const withoutComments = (text) => text.replace(/^\s*\/\/.*\n/gm, '').replace(/\n\n+/g, '\n');
	const files = ['config.js', 'helpers.data.js', 'page.svelte'].map((name) => withoutComments(read(`examples/clock/${name}`)));
	expect(blocks[0]).toBe(read('examples/clock/config.js').trimEnd());
	for (const block of blocks) expect(files.some((file) => file.includes(withoutComments(block))), block).toBe(true);
});

it('the settings of the clock are saved as they are shown in docs/plugins/clock-folder.md', async () => {
	const file = join(tracker, 'settings/clock/default/config-override.json5');
	const page = readFileSync(join(before, 'docs/plugins/clock-folder.md'), 'utf8');
	const shown = JSON.parse(page.match(/```json\n([\s\S]*?)\n```/)[1]);
	const save = (values, fop) => expect(registry.saveOptionDefaults('clock', values, fop).success).toBe(true);
	save({ fontName: 'Consolas', digitSize: 45 });
	save({ digitColor: '#ffff00', backgroundColor: '#1e3a8a' }, 'A');
	save({ digitColor: '#ffffff', backgroundColor: '#7f1d1d' }, 'B');
	expect(JSON5.parse(readFileSync(file, 'utf8'))).toEqual(shown);

	// after a restart, each platform has its own colors
	await registry.reloadScoreboard('clock');
	const { buildOptions } = await import('../src/lib/server/build-options.js');
	const optionsOf = (fop) => buildOptions({ scoreboard: registry.getScoreboard('clock'), url: new URL(`http://tracker.test/clock?fop=${fop}`), registry });
	expect(optionsOf('A')).toMatchObject({ digitColor: '#ffff00', backgroundColor: '#1e3a8a', fontName: 'Consolas' });
	expect(optionsOf('B')).toMatchObject({ digitColor: '#ffffff', backgroundColor: '#7f1d1d', fontName: 'Consolas' });
	expect(optionsOf('C')).toMatchObject({ digitColor: '#ffff00', backgroundColor: '#000000' });

	// back to the default color: the section of that platform is empty
	save({ digitColor: '#ffff00', backgroundColor: '#000000' }, 'B');
	expect(JSON5.parse(readFileSync(file, 'utf8')).platforms).toEqual({ A: shown.platforms.A, B: {} });
});

it('a platform can be prepared before it is in OWLCMS', async () => {
	const file = join(tracker, 'settings/clock/default/config-override.json5');
	const saved = () => JSON5.parse(readFileSync(file, 'utf8'));
	vi.spyOn(hub, 'getDatabaseState').mockReturnValue({ fops: [{ name: 'A' }, { name: 'B' }] });
	vi.spyOn(hub, 'getAvailableFOPs').mockReturnValue(['A', 'B']);
	const { options, platforms } = saved();

	for (const used of ['A', 'B', ' ', undefined]) expect(registry.copyPlatform('clock', used, {}).success).toBe(false);
	expect(saved()).toEqual({ options, platforms });

	// the font is a shared setting: it is not changed
	expect(registry.copyPlatform('clock', ' New ', { digitColor: '#00ff00', backgroundColor: '#000000', fontName: 'Menlo' }).success).toBe(true);
	expect(saved()).toEqual({ options, platforms: { ...platforms, New: { digitColor: '#00ff00' } } });
	expect(registry.copyPlatform('clock', 'New', {}).message).toContain('New');

	// one with only the defaults is there too
	expect(registry.copyPlatform('clock', 'Plain', { digitColor: '#ffff00', backgroundColor: '#000000' }).success).toBe(true);
	expect(saved().platforms.Plain).toEqual({});
	for (const fop of ['New', 'Plain']) registry.deletePlatform('clock', fop);
	expect(saved()).toEqual({ options, platforms });
});

it('a platform that is no longer in OWLCMS keeps its settings until it is deleted', async () => {
	const file = join(tracker, 'settings/clock/default/config-override.json5');
	const sections = () => JSON5.parse(readFileSync(file, 'utf8')).platforms;
	const database = vi.spyOn(hub, 'getDatabaseState').mockReturnValue(null);
	const platforms = vi.spyOn(hub, 'getAvailableFOPs').mockReturnValue(['A']);
	const owlcmsHas = (...names) => {
		database.mockReturnValue({ fops: names.map((name) => ({ name })) });
		platforms.mockReturnValue(names);
	};
	const save = (values, fop) => expect(registry.saveOptionDefaults('clock', values, fop).success).toBe(true);
	const A = { backgroundColor: '#1e3a8a' };
	const C = { digitColor: '#ffffff' };

	owlcmsHas('A', 'B', 'C');
	save(C, 'C');
	expect(sections()).toEqual({ A, B: {}, C });
	expect(registry.deletePlatform('clock', 'C')).toMatchObject({ success: false, error: 'platform_in_use' });

	// B and C are removed in OWLCMS
	owlcmsHas('A');
	save({ digitSize: 40 });
	expect(sections()).toEqual({ A, C });
	await registry.reloadScoreboard('clock');
	expect(registry.getScoreboard('clock').config.savedPlatforms).toEqual(['A', 'C']);

	// the platforms are not known: nothing can be deleted
	database.mockReturnValue(null);
	expect(registry.deletePlatform('clock', 'C').success).toBe(false);

	owlcmsHas('A');
	expect(registry.deletePlatform('clock', 'C').success).toBe(true);
	expect(sections()).toEqual({ A });
	expect(registry.deletePlatform('clock', 'C')).toMatchObject({ success: false, error: 'platform_not_found' });
});
