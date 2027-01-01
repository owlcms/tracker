import { describe, expect, it } from 'vitest';
import { athleteTimerCommand, breakTimerCommand, decisionCommand, sectionLightsCommand, stopwatchCommand } from '../board-state.js';

const at = (now, clockOffsetMs = 0) => ({ now, clockOffsetMs });

describe('the clock of the athlete', () => {
	it('starts with the time that is left, whenever the page is opened', () => {
		const running = { state: 'running', endTimeMillis: 70000, timeRemaining: 60000 };
		expect(athleteTimerCommand(running, at(20000)).payload).toMatchObject({ command: 'start', seconds: 50, silent: true });
		// the clock of this computer is late
		expect(athleteTimerCommand(running, at(20000, 5000)).payload.seconds).toBe(45);
		expect(athleteTimerCommand(running, at(20000)).key).toBe(athleteTimerCommand(running, at(30000)).key);
	});

	it('shows the time when it is set or stopped', () => {
		expect(athleteTimerCommand({ state: 'set', timeRemaining: 120000 }).payload).toMatchObject({ command: 'display', seconds: 120 });
		expect(athleteTimerCommand({ state: 'stopped', timeRemaining: 31000 }).payload).toMatchObject({ command: 'pause', seconds: 31 });
		expect(athleteTimerCommand(null)).toBeNull();
	});
});

describe('the clock of the break', () => {
	it('counts down, or shows what it waits for', () => {
		expect(breakTimerCommand({ state: 'running', visible: true, endTimeMillis: 90000 }, {}, at(30000)).payload).toMatchObject({ command: 'start', seconds: 60 });
		expect(breakTimerCommand({ state: 'stopped' }, { millis: 600000 }).payload).toMatchObject({ command: 'display', seconds: 600, indefinite: false });
		expect(breakTimerCommand({ state: 'running', visible: true, displayText: 'STOP' }, { indefinite: true }).payload).toMatchObject({ command: 'display', indefinite: true });
	});
});

it('the time of a review counts up from its start', () => {
	expect(stopwatchCommand(10000, at(25000)).payload).toMatchObject({ command: 'start', seconds: 15, countUp: true });
	expect(stopwatchCommand(null).payload.command).toBe('display');
});

describe('the lights', () => {
	const full = { visible: true, type: 'FULL_DECISION', ref1: 'good', ref2: 'bad', ref3: 'good' };

	it('are the down signal, then the decision, then nothing', () => {
		expect(decisionCommand({ visible: true, down: true, type: 'DOWN_SIGNAL' }).payload.mode).toBe('down');
		expect(decisionCommand(full).payload).toEqual({ mode: 'decision', singleRef: false, ref1: true, ref2: false, ref3: true });
		expect(decisionCommand({ ...full, visible: false }).payload.mode).toBe('reset');
	});

	it('have a new key when a referee changes the decision', () => {
		expect(decisionCommand(full).key).not.toBe(decisionCommand({ ...full, ref2: 'good' }).key);
	});

	it('are in the middle for a single referee', () => {
		expect(decisionCommand({ ...full, isSingleReferee: true, ref1: 'bad', ref2: null, ref3: null }).payload).toMatchObject({ singleRef: true, ref1: null, ref2: false, ref3: null });
		expect(sectionLightsCommand({ refs: ['white', 'red', 'white'] }).payload).toMatchObject({ ref1: true, ref2: false, ref3: true });
		expect(sectionLightsCommand(null).payload.mode).toBe('reset');
	});
});
