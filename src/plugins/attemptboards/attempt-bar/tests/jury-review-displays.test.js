import { beforeEach, describe, expect, it, vi } from 'vitest';

const hub = vi.hoisted(() => ({
	getFopUpdate: vi.fn(),
	getDatabaseState: vi.fn(),
	getTranslations: vi.fn(),
	getSessionStatus: vi.fn(),
	getSessionAthletes: vi.fn(),
	translate: vi.fn()
}));

vi.mock('$lib/server/competition-hub.js', () => ({ competitionHub: hub }));
vi.mock('$lib/server/flag-resolver.js', () => ({ getFlagUrl: () => null, getPictureUrl: () => null }));
vi.mock('$lib/server/cache-utils.js', () => ({ buildCacheKey: () => String(Math.random()), registerCache: () => {} }));
vi.mock('$lib/server/timer-decision-helpers.js', async () => {
	const actual = await vi.importActual('@owlcms/tracker-core/utils');
	return {
		extractTimerAndDecisionState: actual.extractTimerAndDecisionState,
		extractDecisionDisplayDefaults: actual.extractDecisionDisplayDefaults
	};
});

import { createJuryReviewDisplay } from '$lib/jury-review-display.js';
import { getScoreboardData as attemptBar } from '../helpers.data.js';
import { getScoreboardData as lowerThird } from '../../../video-overlays/lower-third/helpers.data.js';

const translations = {
	'PublicMsg.JuryDeliberation': 'Jury Deliberation',
	'PublicMsg.JuryVote': 'Jury Vote',
	'PublicMsg.AdjudicationPanelReview': 'Adjudication Panel Review',
	'PublicMsg.AdjudicationPanelVote': 'Adjudication Panel Vote',
	'JuryDialog.BadLiftLabel': 'No Lift',
	'JuryNotification.Confirmed': 'Jury Confirmation',
	'Jury.incorrect.5': 'Press-out',
	'Scoreboard.Snatch': 'Snatch',
	'Snatch_number': 'Snatch #{0}',
	'AttemptBoard_attempt_number': '{0}<sup>{0,choice,1#st|2#nd|3#rd}</sup> att.',
	'Group_number': 'Session {0}',
	'RefereeDecisions': 'Referee Decisions',
	'Scoreboard.KgSymbol': '\\u00a0kg'
};

const athlete = {
	athleteKey: '7',
	classname: '',
	fullName: 'ZHAMALOV, Mirlanbek',
	teamName: 'KGZ',
	startNumber: 4,
	category: 'M 75',
	sattempts: [
		{ liftStatus: 'bad', stringValue: '(120)' },
		{ liftStatus: 'request', stringValue: '120' },
		{ liftStatus: 'empty', stringValue: '' }
	],
	cattempts: [],
	liftVotes: {
		1: {
			initial: { referees: [false, true, false], jury: [false, false, true, false] },
			review: { type: 'deliberation', size: 4, round: 1, jury: [false, false, false, false] }
		}
	}
};
const next = { ...athlete, athleteKey: '8', fullName: 'NEXT, Athlete', startNumber: 5, classname: 'current blink' };

const base = {
	sessionName: 'C',
	juryDecisionsOnScoreboard: 'true',
	currentAthleteKey: '8',
	fullName: 'NEXT, Athlete',
	teamName: 'KGZ',
	startNumber: '5',
	weight: '121',
	liftTypeKey: 'Snatch',
	attemptNumber: '1'
};

const review = {
	...base,
	fopState: 'BREAK',
	mode: 'INTERRUPTION',
	breakType: 'JURY',
	decisionState: {
		sequence: 1,
		athleteKey: 7,
		visible: true,
		refs: ['empty', 'empty', 'empty'],
		jury: ['voted', 'empty', 'voted', 'empty'],
		review: 'deliberation',
		reviewVoteOpen: true,
		panelProcedure: false,
		originalRefereeDecisions: [false, true, false]
	}
};

const verdict = (extra = {}) => ({
	...base,
	fopState: 'CURRENT_ATHLETE_DISPLAYED',
	mode: 'CURRENT_ATHLETE',
	adjudicationDecision: {
		decision: false, reversal: false, ruleCode: 5, athleteKey: 7, liftTypeKey: 'Snatch', attemptNumber: 1,
		waitForAnnouncer: false, originalRefereeDecisions: [false, true, false]
	},
	adjudicationDecisionReceivedAt: Date.now(),
	...extra
});

describe('attempt bar and lower third during a jury review', () => {
	beforeEach(() => {
		hub.getDatabaseState.mockReturnValue({});
		hub.getTranslations.mockReturnValue(translations);
		hub.getSessionStatus.mockReturnValue({ isDone: false });
		hub.getSessionAthletes.mockReturnValue([athlete, next]);
		hub.translate.mockImplementation((key) => translations[key] || `!${key}`);
	});

	it('shows the attempt and the requested weight like the OWLCMS current athlete page', () => {
		const lifting = { ...next, sattempts: [athlete.sattempts[0], { liftStatus: 'current', stringValue: '121' }, {}] };
		hub.getSessionAthletes.mockReturnValue([athlete, lifting]);
		hub.getFopUpdate.mockReturnValue({ ...base, fopState: 'CURRENT_ATHLETE_DISPLAYED', mode: 'CURRENT_ATHLETE', attemptNumber: '2' });
		const { board } = attemptBar('A', {});
		expect(board.lift).toBe('2<sup>nd</sup> att.');
		// highlighted, never blinking
		expect(board.athlete.sattempts[1]).toEqual({ value: '121', className: 'current' });
	});

	it('shows the athlete under review on the attempt bar, not the next athlete', () => {
		hub.getFopUpdate.mockReturnValue(review);
		const data = attemptBar('A', {});
		expect(data.reviewBoard).toMatchObject({
			mode: 'CURRENT_ATHLETE',
			fullName: 'ZHAMALOV, Mirlanbek',
			startNumber: 4,
			lift: '1<sup>st</sup> att.',
			weight: '120',
			juryLabel: 'Jury Deliberation',
			juryDecisions: ['voted', 'empty', 'voted', 'empty'],
			verdictText: ''
		});
		// nothing highlighted as the next lift during a review
		expect(data.reviewBoard.athlete.sattempts.map((c) => c.className)).toEqual(['fail', 'request', 'empty']);
	});

	it('shows the verdict with its reason, then goes back to the platform board', () => {
		hub.getFopUpdate.mockReturnValue(verdict());
		const data = attemptBar('A', {});
		expect(data.reviewBoard).toMatchObject({ verdict: 'fail', verdictText: 'No Lift', verdictRule: '5 - Press-out' });
		expect(data.reviewBoard.expiresAt).toBeGreaterThan(Date.now());
		expect(data.board.fullName).toBe('NEXT, Athlete');

		hub.getFopUpdate.mockReturnValue(verdict({ adjudicationDecisionReceivedAt: Date.now() - 6000 }));
		expect(attemptBar('A', {}).reviewBoard).toBeNull();
	});

	it('stays on the athlete who lifted while the decision is shown', () => {
		hub.getFopUpdate.mockReturnValue({
			...base,
			fopState: 'DECISION_VISIBLE',
			mode: 'CURRENT_ATHLETE',
			decisionsVisible: 'true',
			decisionLift: { athleteKey: '7', liftIndex: 0, weight: '120' },
			decisionState: { athleteKey: 7, visible: true, refs: ['red', 'white', 'red'], jury: ['voted', 'empty', 'empty', 'empty'] }
		});
		expect(attemptBar('A', {}).board).toMatchObject({
			fullName: 'ZHAMALOV, Mirlanbek', lift: '1<sup>st</sup> att.', weight: '120', showDecisions: true, down: false,
			decisions: ['red', 'white', 'red'], juryDecisions: ['voted', 'empty', 'empty', 'empty']
		});
		expect(lowerThird('A', {}).liftDecision).toMatchObject({ key: '7:0' });
		expect(lowerThird('A', {}).currentAthleteInfo).toMatchObject({
			fullName: 'ZHAMALOV, Mirlanbek', weight: '120', category: 'M 75', attempt: 'Snatch #1'
		});
	});

	it('drops a verdict at its time, and does not bring it back from a cached answer', () => {
		vi.useFakeTimers();
		const display = createJuryReviewDisplay();
		let shown;
		display.subscribe((value) => { shown = value; });
		const cached = { expiresAt: Date.now() + 5000 };
		display.set(cached);
		expect(shown).toBe(cached);
		vi.advanceTimersByTime(5000);
		expect(shown).toBeNull();
		display.set(cached);
		expect(shown).toBeNull();
		vi.useRealTimers();
	});

	it('shows the original decision and the jury vote on the lower third', () => {
		hub.getFopUpdate.mockReturnValue(verdict());
		const { juryReview, labels } = lowerThird('A', {});
		expect(juryReview.initial).toEqual({ referees: ['red', 'white', 'red'], jury: ['red', 'red', 'white', 'red'] });
		expect(juryReview.revote).toMatchObject({ referees: [], jury: ['red', 'red', 'red', 'red'], round: 1 });
		expect(juryReview.texts).toMatchObject({ reversal: 'Jury Confirmation', verdict: 'No Lift', revote: 'Jury Vote' });
		expect(juryReview.texts.attempt).toBe('Snatch #1');
		expect(labels).toMatchObject({ decisions: 'Referee Decisions', kg: '\u00a0kg' });
		expect(juryReview.athlete.attempts.map((a) => a.value)).toEqual(['(120)', '120', '', '', '', '']);
		hub.getTranslations.mockReturnValue({ ...translations, Decisions: 'Decisions' });
		expect(lowerThird('A', {}).labels.decisions).toBe('Decisions');
	});

	it('shows the category, attempt and weight of the current athlete on the lower third, not during a break', () => {
		hub.getFopUpdate.mockReturnValue({ ...base, liftTypeKey: 'Snatch', attemptNumber: '2', mode: 'CURRENT_ATHLETE' });
		expect(lowerThird('A', {}).currentAthleteInfo).toMatchObject({
			fullName: 'NEXT, Athlete', category: 'M 75', attempt: 'Snatch #2', weight: '121'
		});
		hub.getFopUpdate.mockReturnValue({ ...base, fullName: 'Session C', mode: 'LIFT_COUNTDOWN' });
		expect(lowerThird('A', {}).currentAthleteInfo.attempt).toBe('');
	});

	it('stays on the lift on the lower third until the jury has voted, after OWLCMS went on', () => {
		const lastDecision = { athleteKey: '7', liftIndex: 0, weight: '120', referees: ['red', 'white', 'red'] };
		// OWLCMS has already cleared the referee lights
		const after = (jury, extra = {}) => ({
			...base,
			fopState: 'CURRENT_ATHLETE_DISPLAYED',
			mode: 'CURRENT_ATHLETE',
			decisionState: { athleteKey: 7, visible: false, review: 'none', refs: ['empty', 'empty', 'empty'], jury },
			lastDecision: { ...lastDecision, jury },
			...extra
		});
		hub.getFopUpdate.mockReturnValue(after(['voted', 'empty', 'empty', 'empty']));
		const data = lowerThird('A', {});
		expect(data.currentAthleteInfo.fullName).toBe('NEXT, Athlete');
		expect(data.liftDecision).toMatchObject({
			key: '7:0', final: false, athlete: { fullName: 'ZHAMALOV, Mirlanbek', attempt: 'Snatch #1', weight: '120' },
			decisions: { referees: ['red', 'white', 'red'], jury: ['voted', 'empty', 'empty', 'empty'] }
		});

		hub.getFopUpdate.mockReturnValue(after(['red', 'red', 'white', 'red']));
		expect(lowerThird('A', {}).liftDecision).toMatchObject({ key: '7:0', final: true });
		// no jury: the referees' decision is the final call
		hub.getFopUpdate.mockReturnValue(after([]));
		expect(lowerThird('A', {}).liftDecision.final).toBe(true);
		// hidden jury votes are still waited for
		hub.getFopUpdate.mockReturnValue(after(['voted', 'empty', 'empty', 'empty'], { juryDecisionsOnScoreboard: 'false' }));
		expect(lowerThird('A', {}).liftDecision).toMatchObject({ final: false, decisions: { jury: [] } });

		hub.getFopUpdate.mockReturnValue(after([], { lastDecision: undefined }));
		expect(lowerThird('A', {}).liftDecision).toBeNull();
		// the verdict on this lift replaces the decision
		hub.getFopUpdate.mockReturnValue(after([], { adjudicationDecision: verdict().adjudicationDecision }));
		expect(lowerThird('A', {}).liftDecision).toBeNull();
	});

	it('shows an adjudication panel review like its vote, with another label', () => {
		const panel = (extra) => ({
			...review,
			decisionState: { ...review.decisionState, review: 'panel', panelReview: true, panelProcedure: true, ...extra }
		});
		hub.getFopUpdate.mockReturnValue(panel({ reviewVoteOpen: false }));
		const before = lowerThird('A', {}).juryReview;
		expect(before.revote).toMatchObject({ referees: ['empty', 'empty', 'empty'], jury: ['empty', 'empty', 'empty', 'empty'] });
		expect(before.texts).toMatchObject({ revote: 'Adjudication Panel Review', status: 'Adjudication Panel Review' });

		hub.getFopUpdate.mockReturnValue(panel({ reviewVoteOpen: true, reviewVoteCalled: true, jury: ['empty', 'empty', 'empty', 'empty'] }));
		const voting = lowerThird('A', {}).juryReview;
		expect(voting.revote.referees.concat(voting.revote.jury)).toEqual(before.revote.referees.concat(before.revote.jury));
		expect(voting.texts.revote).toBe('Adjudication Panel Vote');

		hub.getFopUpdate.mockReturnValue({ ...panel({ reviewVoteOpen: false }), juryDecisionsOnScoreboard: 'false' });
		expect(lowerThird('A', {}).juryReview).toMatchObject({
			revote: { referees: [], jury: [] }, texts: { revote: 'Adjudication Panel Review' }
		});
	});

	it('keeps the jury votes private when the OWLCMS setting hides them', () => {
		hub.getFopUpdate.mockReturnValue({ ...review, juryDecisionsOnScoreboard: 'false' });
		const { reviewBoard } = attemptBar('A', {});
		// as OWLCMS LowerThirdReview: no lights at all while the hidden vote is open
		expect(reviewBoard).toMatchObject({ juryDecisions: [], decisions: [], juryLabel: 'Jury Deliberation' });
		const { juryReview } = lowerThird('A', {});
		expect(juryReview).toMatchObject({ revote: { referees: [], jury: [] }, texts: { revote: 'Jury Deliberation' } });
		expect(juryReview.initial.jury).toEqual([]);
		expect(juryReview.initial.referees).toEqual(['red', 'white', 'red']);
	});
});
