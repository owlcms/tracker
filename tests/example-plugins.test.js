import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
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
