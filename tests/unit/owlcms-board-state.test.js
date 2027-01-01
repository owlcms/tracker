import { describe, expect, it } from 'vitest';
import {
	athleteTimerCommand, attemptBoardBreakTimer, attemptBoardLightsCommand, breakTimerCommand, decisionCommand, sectionLightsCommand, stopwatchCommand
} from '../../src/lib/owlcms-board/board-state.js';
import { buildDecisionView } from '../../src/lib/decision-display.js';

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

describe('the lights of the attempt board', () => {
	const lights = (decisionState, more = {}) => {
		const state = { visible: true, refs: ['white', 'red', 'white'], jury: [], ...decisionState };
		const view = buildDecisionView({ decisionState: state }, { isCurrentAthlete: true, showDecisions: true, showJuryVotes: true, ...more });
		return attemptBoardLightsCommand(view, state);
	};
	const review = { isCurrentAthlete: false, isBreak: true, breakType: 'JURY' };

	it('are the down signal, the decision, then nothing', () => {
		expect(lights({ down: true }).payload).toEqual({ mode: 'down', singleRef: false });
		expect(lights({}).payload).toEqual({ mode: 'decision', singleRef: false, ref1: true, ref2: false, ref3: true });
		expect(lights({ visible: false }).payload).toEqual({ mode: 'reset', showDecision: false });
		expect(lights({}, { showDecisions: false }).payload.mode).toBe('reset');
	});

	it('show who has voted again, with the referees only when they are part of the panel', () => {
		const vote = { reviewVoteOpen: true, refs: ['empty', 'empty', 'empty'], jury: ['voted', 'empty', 'empty'] };
		expect(lights(vote, review).payload).toEqual({ mode: 'panel', singleRef: false, hideReferees: true, refStates: vote.refs, juryStates: vote.jury });
		expect(lights({ ...vote, panelProcedure: true }, review).payload.hideReferees).toBe(false);
		expect(lights(vote, review).key).not.toBe(lights({ ...vote, jury: ['voted', 'voted', 'empty'] }, review).key);
	});

	it('follow an OWLCMS that does not send the cells', () => {
		const view = buildDecisionView({ visible: true, ref1: 'good', ref2: 'bad', ref3: 'bad' }, { isCurrentAthlete: true, showDecisions: true });
		expect(attemptBoardLightsCommand(view).payload).toMatchObject({ mode: 'decision', ref1: true, ref2: false, ref3: false });
	});
});

it('the attempt board shows the clock of a break when its time is known', () => {
	expect(attemptBoardBreakTimer({ state: 'running', visible: true })).toEqual({ breakTimerRunning: true, breakTimerHasTime: true });
	expect(attemptBoardBreakTimer({ state: 'stopped' }, { millis: 600000 })).toEqual({ breakTimerRunning: false, breakTimerHasTime: true });
	expect(attemptBoardBreakTimer(null, { indefinite: true, millis: 600000 }).breakTimerHasTime).toBe(false);
});
