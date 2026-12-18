import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/competition-hub.js', async () => ({
	competitionHub: (await vi.importActual('@owlcms/tracker-core')).competitionHub
}));
vi.mock('$lib/server/flag-resolver.js', () => ({ getFlagUrl: () => null, getPictureUrl: () => null }));

import { competitionHub as hub } from '@owlcms/tracker-core';
import { getScoreboardData } from '../helpers.data.js';

const INITIAL = { referees: ['white', 'white', 'red'], jury: ['red', 'red', 'red', 'white'] };
const NONE = { referees: ['empty', 'empty', 'empty'], jury: ['empty', 'empty', 'empty', 'empty'] };

describe('lower third during an adjudication panel review', () => {
	let sequence = 0;
	const lifter = {
		key: '8', athleteKey: '8', fullName: 'THÉRIAULT Laurence', teamName: 'Les Géants', startNumber: 8, category: 'SR F 57',
		sattempts: [{ liftStatus: 'good', stringValue: '67' }, { liftStatus: 'good', stringValue: '68' }], cattempts: []
	};
	const lights = () => {
		const { juryReview } = getScoreboardData('A', {});
		return { initial: juryReview.initial, vote: { referees: juryReview.revote.referees, jury: juryReview.revote.jury } };
	};
	/** decisionState as OWLCMS sends it during the review */
	const send = (decisionEventType, cells, extra) => {
		vi.advanceTimersByTime(100);
		hub.handleOwlcmsMessage({
			fop: 'A', mode: 'INTERRUPTION', fopState: 'BREAK', breakType: 'JURY', decisionEventType,
			decisionState: {
				sequence: ++sequence, athleteKey: 8, visible: true, down: false, singleRef: false,
				refs: cells.referees, jury: cells.jury, review: 'deliberation', panelReview: true, panelProcedure: true,
				reviewVoteOpen: false, reviewVoteCalled: false, originalRefereeDecisions: [true, true, false], ...extra
			}
		}, 'decision');
		return lights();
	};

	beforeEach(() => {
		vi.useFakeTimers();
		vi.spyOn(hub, 'isReady').mockReturnValue(true);
		hub.fopUpdates = {};
		const session = {
			fop: 'A', sessionName: 'F1', juryDecisionsOnScoreboard: 'true', sessionAthletes: [lifter], startOrderKeys: ['8'],
			currentAthleteKey: '8'
		};
		const timer = (athleteTimerEventType, athleteMillisRemaining, fopState) =>
			hub.handleOwlcmsMessage({ fop: 'A', athleteTimerEventType, athleteMillisRemaining, fopState }, 'timer');
		hub.handleOwlcmsMessage({ ...session, uiEvent: 'LiftingOrderUpdated', mode: 'CURRENT_ATHLETE', fopState: 'CURRENT_ATHLETE_DISPLAYED' }, 'update');
		timer('StartTime', '60000', 'TIME_RUNNING');
		timer('StopTime', '56079', 'TIME_STOPPED');
		timer('SetTime', '60000', 'CURRENT_ATHLETE_DISPLAYED');
		hub.handleOwlcmsMessage({ ...session, uiEvent: 'BreakStarted', mode: 'INTERRUPTION', fopState: 'BREAK', breakType: 'JURY' }, 'update');
		// the break stops a clock that is not running
		timer('StopTime', '60000', 'BREAK');
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it.each([
		['called by the Jury Chair', true],
		['started by the panel members', false]
	])('empty during the review, gray as the votes come in, revealed when all are in: vote %s', (_, reviewVoteCalled) => {
		const open = { reviewVoteOpen: true, reviewVoteCalled };
		expect(send('JURY_UPDATE', INITIAL, {}).vote).toEqual(NONE);
		const some = { referees: ['empty', 'voted', 'empty'], jury: ['voted', 'empty', 'voted', 'empty'] };
		expect(send('PANEL_VOTE', some, open).vote).toEqual(some);
		const all = { referees: ['white', 'red', 'red'], jury: ['red', 'red', 'red', 'white'] };
		// the vote stays open until the Jury Chair decides
		expect(send('PANEL_VOTE', all, open).vote).toEqual(all);
	});

	it('shows a challenge like a panel review, with another label', () => {
		const challenge = { review: 'challenge', panelReview: false };
		const label = () => getScoreboardData('A', {}).juryReview.revote.labelKey;
		expect(send('JURY_UPDATE', INITIAL, challenge)).toEqual({ initial: INITIAL, vote: NONE });
		expect(label()).toBe('PublicMsg.CHALLENGE');
		expect(send('PANEL_VOTE_CALLED', NONE, { ...challenge, reviewVoteOpen: true, reviewVoteCalled: true })).toEqual({ initial: INITIAL, vote: NONE });
		expect(label()).toBe('PublicMsg.AdjudicationPanelVote');
	});

	it('shows a review started by the Jury Chair like an automatic panel review', () => {
		// OWLCMS sets panelReview only for the automatic one
		expect(send('JURY_UPDATE', INITIAL, { panelReview: false })).toEqual({ initial: INITIAL, vote: NONE });
		expect(getScoreboardData('A', {}).juryReview.revote.labelKey).toBe('PublicMsg.AdjudicationPanelReview');
	});

	it.each([
		['PublicMsg.JuryDeliberation', {}],
		['PublicMsg.JuryReview', { juryReview: true }],
		['PublicMsg.JuryRefereeDiscussion', { summonBreak: true }],
		// opens with the deliberation, not called by the Jury Chair
		['PublicMsg.JuryDeliberation', { reviewVoteOpen: true, jury: ['empty', 'empty', 'empty'] }],
		['PublicMsg.JuryVote', { reviewVoteOpen: true, reviewVoteCalled: true, jury: ['empty', 'empty', 'empty'] }]
	])('without the seven-person panel, %s has the same look: one label and the jury circles', (labelKey, extra) => {
		const jury = { referees: INITIAL.referees, jury: ['white', 'red', 'red'] };
		const { vote } = send('JURY_UPDATE', jury, { panelReview: false, panelProcedure: false, ...extra });
		expect(vote).toEqual({ referees: [], jury: ['empty', 'empty', 'empty'] });
		const { texts, revote } = getScoreboardData('A', {}).juryReview;
		expect(revote.labelKey).toBe(labelKey);
		expect(texts.revote).toBe(texts.status);
	});

	it('shows only the jury circles for a challenge without the seven-person panel', () => {
		const jury = { referees: INITIAL.referees, jury: ['white', 'red', 'red'] };
		expect(send('JURY_UPDATE', jury, { review: 'challenge', panelReview: false, panelProcedure: false }))
			.toEqual({ initial: jury, vote: { referees: [], jury: ['empty', 'empty', 'empty'] } });
	});

	it('keeps the original decisions on their own line during the vote', () => {
		send('JURY_UPDATE', INITIAL, {});
		expect(lights().initial).toEqual(INITIAL);
		expect(send('PANEL_VOTE_CALLED', NONE, { reviewVoteOpen: true, reviewVoteCalled: true }).initial).toEqual(INITIAL);
		const all = { referees: ['white', 'red', 'red'], jury: ['white', 'red', 'red', 'red'] };
		expect(send('PANEL_VOTE', all, { reviewVoteOpen: true, reviewVoteCalled: true })).toEqual({ initial: INITIAL, vote: all });

		// the votes are closed before the decision is sent: they are not the original decisions
		const adjudicationDecision = {
			decision: false, reversal: true, ruleCode: 2, athleteKey: 8, liftTypeKey: 'Snatch', attemptNumber: 2,
			originalRefereeDecisions: [true, true, false], refereeVotes: [true, false, false],
			juryVotes: [true, false, false, false], panelDecision: true, waitForAnnouncer: false
		};
		send('PANEL_VOTE', all, {});
		vi.advanceTimersByTime(100);
		hub.handleOwlcmsMessage({
			fop: 'A', mode: 'CURRENT_ATHLETE', fopState: 'DECISION_VISIBLE', breakType: '', decisionEventType: 'JURY_DECISION', adjudicationDecision
		}, 'decision');
		expect(getScoreboardData('A', {})).toMatchObject({ juryReview: { kind: 'verdict' }, stoppedClock: '0:57' });
		expect(lights()).toEqual({ initial: INITIAL, vote: all });
		// the session still has the attempt as a good lift
		expect(getScoreboardData('A', {}).juryReview.athlete.attempts.slice(0, 2).map((a) => a.status)).toEqual(['good', 'bad']);

		// the update that OWLCMS sends with the decision has the corrected results; the verdict stays
		const corrected = { ...lifter, sattempts: [lifter.sattempts[0], { liftStatus: 'bad', stringValue: '68' }, { liftStatus: 'current', stringValue: '68' }] };
		vi.advanceTimersByTime(100);
		hub.handleOwlcmsMessage({
			fop: 'A', uiEvent: 'JuryNotification', sessionName: 'F1', mode: 'CURRENT_ATHLETE', fopState: 'DECISION_VISIBLE',
			juryDecisionsOnScoreboard: 'true', sessionAthletes: [corrected], startOrderKeys: ['8'], currentAthleteKey: '8',
			athleteTimerEventType: 'SetTime', athleteMillisRemaining: '120000'
		}, 'update');
		expect(getScoreboardData('A', {})).toMatchObject({ juryReview: { kind: 'verdict' }, stoppedClock: '0:57' });
		expect(lights()).toEqual({ initial: INITIAL, vote: all });
		expect(getScoreboardData('A', {}).juryReview.athlete.attempts.slice(0, 3).map((a) => a.value)).toEqual(['67', '68', '68']);
	});
});
