import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/competition-hub.js', async () => ({
	competitionHub: (await vi.importActual('@owlcms/tracker-core')).competitionHub
}));
vi.mock('$lib/server/flag-resolver.js', () => ({ getFlagUrl: () => null, getPictureUrl: () => null }));

import { competitionHub as hub } from '@owlcms/tracker-core';
import { getScoreboardData } from '../helpers.data.js';

/** OWLCMS sends the name to display; the registration names come with the athlete. */
describe('lower third for an athlete with a preferred name', () => {
	const PREFERRED = 'LAFOND, Léa';
	const lifter = {
		athlete: { key: '8', lastName: 'Lafond', firstName: 'Léa-Rose', preferredFirstName: 'Léa', speakerNotes: 'LAY-ah' },
		displayInfo: {
			fullName: PREFERRED, teamName: 'Les Géants', startNumber: '8', category: 'SR F 57', classname: 'current blink',
			sattempts: [{ liftStatus: 'good', stringValue: '67' }], cattempts: []
		}
	};
	const session = {
		fop: 'A', sessionName: 'F1', juryDecisionsOnScoreboard: 'true', sessionAthletes: [lifter], startOrderKeys: ['8'],
		currentAthleteKey: '8', fullName: PREFERRED, teamName: 'Les Géants', weight: '67', attemptNumber: 1, liftTypeKey: 'Snatch'
	};
	const decide = (extra) => hub.handleOwlcmsMessage({
		fop: 'A', ...extra,
		decisionState: {
			athleteKey: 8, visible: true, down: false, singleRef: false, refs: ['white', 'white', 'red'],
			jury: ['white', 'white', 'red'], originalRefereeDecisions: [true, true, false], sequence: 1, ...extra.decisionState
		}
	}, 'decision');
	/** every name shown, wherever it is in the data sent to the page */
	const names = () => {
		const text = JSON.stringify(getScoreboardData('A', {}));
		expect(text).not.toContain('LAY-ah');
		return new Set([...text.matchAll(/"fullName":"([^"]*)"/g)].map((match) => match[1]).filter((name) => /lafond/i.test(name)));
	};

	beforeEach(() => {
		vi.spyOn(hub, 'isReady').mockReturnValue(true);
		hub.fopUpdates = {};
		hub.handleOwlcmsMessage({ ...session, uiEvent: 'LiftingOrderUpdated', mode: 'CURRENT_ATHLETE', fopState: 'CURRENT_ATHLETE_DISPLAYED' }, 'update');
	});
	afterEach(() => vi.restoreAllMocks());

	it('shows the preferred name of the current athlete', () => {
		expect(names()).toEqual(new Set([PREFERRED]));
	});

	it('shows the preferred name with the decision', () => {
		hub.handleOwlcmsMessage({ fop: 'A', athleteTimerEventType: 'StartTime', athleteMillisRemaining: '60000', fopState: 'TIME_RUNNING' }, 'timer');
		decide({ mode: 'CURRENT_ATHLETE', fopState: 'DECISION_VISIBLE', decisionEventType: 'FULL_DECISION' });
		expect(getScoreboardData('A', {}).liftDecision.athlete.fullName).toBe(PREFERRED);
		expect(names()).toEqual(new Set([PREFERRED]));
	});

	it('shows the preferred name during a jury review', () => {
		hub.handleOwlcmsMessage({ ...session, fullName: 'Session F1 &ndash; Jury', uiEvent: 'BreakStarted', mode: 'INTERRUPTION', fopState: 'BREAK', breakType: 'JURY' }, 'update');
		decide({ mode: 'INTERRUPTION', fopState: 'BREAK', breakType: 'JURY', decisionEventType: 'JURY_UPDATE', decisionState: { review: 'deliberation' } });
		const { juryReview } = getScoreboardData('A', {});
		expect(juryReview.athlete.fullName).toBe(PREFERRED);
		expect(names()).toEqual(new Set([PREFERRED]));
	});
});
