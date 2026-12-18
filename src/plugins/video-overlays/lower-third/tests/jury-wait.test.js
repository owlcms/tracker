import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/competition-hub.js', async () => ({
	competitionHub: (await vi.importActual('@owlcms/tracker-core')).competitionHub
}));
vi.mock('$lib/server/flag-resolver.js', () => ({ getFlagUrl: () => null, getPictureUrl: () => null }));

import { competitionHub as hub } from '@owlcms/tracker-core';
import { getScoreboardData } from '../helpers.data.js';

const EMPTY = ['empty', 'empty', 'empty'];
const NO_VOTES = ['empty', 'empty', 'empty', 'empty'];
const REFS = ['white', 'white', 'red'];

const athlete = (key, fullName) => ({
	key, athleteKey: key, fullName, teamName: 'T', startNumber: 1, category: 'SR F 57',
	sattempts: [{ liftStatus: 'request', stringValue: '66' }], cattempts: []
});

/** the messages in the order in which OWLCMS sends them for a lift, with a four-member jury */
describe('lower third waiting for the jury', () => {
	let sequence;
	const send = (type, params) => {
		vi.advanceTimersByTime(100); // the plugin cache follows the time of the last update
		hub.handleOwlcmsMessage({ fop: 'A', mode: 'CURRENT_ATHLETE', ...params }, type);
	};
	const state = (extra) => ({
		sequence: ++sequence, athleteKey: 5, visible: false, down: false, singleRef: false, refs: EMPTY, jury: NO_VOTES,
		review: 'none', panelProcedure: true, ...extra
	});
	const update = (currentAthleteKey, fullName, extra) => send('update', {
		uiEvent: 'LiftingOrderUpdated', sessionName: 'F1', juryDecisionsOnScoreboard: 'true',
		sessionAthletes: [athlete('5', 'LARRIVÉE Mariane'), athlete('8', 'THÉRIAULT Laurence')], startOrderKeys: ['5', '8'],
		currentAthleteKey, fullName, teamName: 'T', liftTypeKey: 'Snatch', attemptNumber: '1', weight: '66', ...extra
	});
	const board = () => getScoreboardData('A', {});

	beforeEach(() => {
		vi.useFakeTimers();
		sequence = 0;
		vi.spyOn(hub, 'isReady').mockReturnValue(true);
		hub.fopUpdates = {};
		update('5', 'LARRIVÉE Mariane', { fopState: 'CURRENT_ATHLETE_DISPLAYED', decisionState: state() });
		send('timer', { athleteTimerEventType: 'StartTime', athleteMillisRemaining: '60000', fopState: 'TIME_RUNNING' });
		send('timer', { athleteTimerEventType: 'StopTime', athleteMillisRemaining: '55191', fopState: 'TIME_STOPPED' });
		send('decision', { decisionEventType: 'DOWN_SIGNAL', down: 'true', decisionsVisible: 'false', fopState: 'DOWN_SIGNAL_VISIBLE', decisionState: state({ visible: true, down: true }) });
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	const decide = () => {
		send('decision', { decisionEventType: 'initialDecision', d1: 'true', d2: 'true', d3: 'false', fopState: 'DOWN_SIGNAL_VISIBLE', decisionState: state({ visible: true, down: true }) });
		send('decision', { decisionEventType: 'FULL_DECISION', d1: 'true', d2: 'true', d3: 'false', decisionsVisible: 'true', down: 'false', fopState: 'DECISION_VISIBLE', decisionState: state({ visible: true, refs: REFS }) });
	};
	const goOn = () => {
		update('8', 'THÉRIAULT Laurence', { fopState: 'DECISION_VISIBLE', decisionState: state({ visible: true, refs: REFS }) });
		// the platform leaves DECISION_VISIBLE only after the reset is sent
		send('decision', { decisionEventType: 'RESET', decisionsVisible: 'false', down: 'false', fopState: 'DECISION_VISIBLE', decisionState: state() });
		update('8', 'THÉRIAULT Laurence', { fopState: 'CURRENT_ATHLETE_DISPLAYED', decisionState: state() });
		send('timer', { athleteTimerEventType: 'SetTime', athleteMillisRemaining: '60000', fopState: 'CURRENT_ATHLETE_DISPLAYED' });
	};

	it('shows all seven cells from the down signal', () => {
		expect(board()).toMatchObject({ displayMode: 'decision', liftDecision: null, juryCells: NO_VOTES, stoppedClock: '0:56' });
	});

	it('stays on the lift with the seven decisions until the last jury vote', () => {
		const waiting = (jury) => ({
			final: false, athlete: { fullName: 'LARRIVÉE Mariane' }, decisions: { referees: REFS, jury }
		});
		decide();
		expect(board().liftDecision).toMatchObject(waiting(NO_VOTES));
		goOn();
		expect(board().currentAthleteInfo.fullName).toBe('THÉRIAULT Laurence');
		// the clock of the platform is already the one of the next athlete
		expect(board().timer).toMatchObject({ state: 'set', timeRemaining: 60000 });
		expect(board().stoppedClock).toBe('0:56');
		expect(board().liftDecision).toMatchObject(waiting(NO_VOTES));

		const vote = (jury) => send('decision', { decisionEventType: 'JURY_UPDATE', fopState: 'CURRENT_ATHLETE_DISPLAYED', decisionState: state({ jury }) });
		vote(['voted', 'empty', 'voted', 'empty']);
		expect(board().liftDecision).toMatchObject(waiting(['voted', 'empty', 'voted', 'empty']));
		vote(['white', 'white', 'red', 'white']);
		expect(board().liftDecision).toMatchObject({ final: true, decisions: { referees: REFS, jury: ['white', 'white', 'red', 'white'] } });
	});

	it('goes to the next lift when its clock starts', () => {
		decide();
		goOn();
		send('timer', { athleteTimerEventType: 'StartTime', athleteMillisRemaining: '60000', fopState: 'TIME_RUNNING' });
		expect(board().liftDecision).toBeNull();
		expect(board().stoppedClock).toBe('');
	});
});
