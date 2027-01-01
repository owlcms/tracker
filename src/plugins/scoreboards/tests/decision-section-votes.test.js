import { beforeEach, describe, expect, it } from 'vitest';
import { createDecisionSectionVotes } from '$lib/decision-section-votes.js';
import { decisionSectionProperties, sectionLightsCommand } from '$lib/owlcms-board/board-state.js';
import { computeDecisionBlockView } from '$lib/decision-block-display.js';

const W = 'white';
const R = 'red';
const V = 'voted';
const E = 'empty';
const NO_ONE = [E, E, E];

let votes;
beforeEach(() => { votes = createDecisionSectionVotes(); });

const decision = { state: 'decision', athlete: { key: 11 } };
const review = { state: 'deliberation', deliberationType: 'START_DELIBERATION', athlete: { key: 11 }, verdict: null };
const verdict = { ...review, verdict: { good: false } };
const sent = (jury, more = {}) => ({ athleteKey: 11, visible: true, down: false, refs: [W, W, R], jury, ...more });
/** the attempt board is cleared, and is about the next athlete */
const clearedFor = (athleteKey, jury = NO_ONE) => sent(jury, { athleteKey, visible: false, refs: NO_ONE });
const show = (decisionBlock, decisionState, more = {}) => votes({ active: true, showJury: true, decisionBlock, decisionState, initialJury: null, ...more });

describe('the votes of the jury on a lift', () => {
	it('are as OWLCMS sends them: hidden until all have voted', () => {
		expect(show(decision, sent(NO_ONE)).jury).toEqual(NO_ONE);
		expect(show(decision, sent([V, E, V])).jury).toEqual([V, E, V]);
		expect(show(decision, sent([W, R, W])).jury).toEqual([W, R, W]);
	});

	it('stay until the section closes, when the attempt board is cleared and the next athlete is announced', () => {
		show(decision, sent([W, R, W]));
		expect(show(decision, clearedFor(11)).jury).toEqual([W, R, W]);
		expect(show(decision, clearedFor(22)).jury).toEqual([W, R, W]);
		expect(show(decision, clearedFor(22), { active: false }).jury).toEqual([]);
		// the next lift of the same athlete starts again
		expect(show(decision, sent(NO_ONE)).jury).toEqual(NO_ONE);
	});

	it('are found by a page that is opened after the attempt board is cleared', () => {
		const initialJury = { athleteKey: '11', jury: [W, W, W] };
		expect(show(decision, clearedFor(22), { initialJury }).jury).toEqual([W, W, W]);
		votes = createDecisionSectionVotes();
		expect(show(decision, clearedFor(22), { initialJury: { athleteKey: '22', jury: [R, R, R] } }).jury).toEqual(NO_ONE);
	});

	it('are not shown when OWLCMS hides them, nor without a jury', () => {
		expect(show(decision, sent([W, R, W]), { showJury: false })).toEqual({ jury: [], referees: null });
		expect(show(decision, sent([])).jury).toEqual([]);
		expect(show(decision, null).jury).toEqual([]);
	});
});

describe('the votes of a review', () => {
	it('of the jury replace those on the lift, and stay with the verdict', () => {
		show(decision, sent([W, R, W]));
		expect(show(review, sent(NO_ONE, { reviewVoteOpen: true }))).toEqual({ jury: NO_ONE, referees: null });
		show(review, sent([R, R, W]));
		expect(show(verdict, clearedFor(22)).jury).toEqual([R, R, W]);
	});

	it('of a panel also have those of the referees', () => {
		const panel = { panelProcedure: true };
		const voting = show(review, sent([V, E, E, E], { ...panel, refs: [V, E, E] }));
		expect(voting).toEqual({ jury: [V, E, E, E], referees: [V, E, E] });
		show(review, sent([R, R, W, R], { ...panel, refs: [R, R, W] }));
		expect(show(verdict, clearedFor(22, [E, E, E, E]))).toEqual({ jury: [R, R, W, R], referees: [R, R, W] });
	});

	it('are cleared when the vote is cancelled', () => {
		show(review, sent([R, R, W], { panelProcedure: true }));
		const afterwards = { jury: NO_ONE, referees: null };
		expect(show(review, clearedFor(11))).toEqual(afterwards);
		expect(show(verdict, clearedFor(11))).toEqual(afterwards);
	});

	it('are not shown for a verdict that had no review', () => {
		show(decision, sent([W, R, W]));
		expect(show({ ...verdict, deliberationType: null }, sent([W, R, W])).jury).toEqual([]);
	});
});

it('the OWLCMS board has the circles, and the lights of the panel', () => {
	const state = { decisionBlock: { ...decision, refLights: { singleRef: false, refs: [W, W, R] } }, mode: 'CURRENT_ATHLETE' };
	const view = computeDecisionBlockView(state);
	const properties = (jury) => decisionSectionProperties(view, { ...state, votes: { jury, referees: null } });
	expect(properties([W, R, W])).toMatchObject({ juryDecisions: [W, R, W], decisionSectionHideJuryLights: false, decisionSectionHideRefereeLights: false });
	expect(properties([])).toMatchObject({ decisionSectionHideJuryLights: true });
	expect(sectionLightsCommand(view.refLights, [V, E, E]).payload).toEqual({ mode: 'panel', refStates: [V, E, E] });
	expect(sectionLightsCommand(view.refLights, [R, R, W]).payload).toMatchObject({ mode: 'decision', ref1: false, ref2: false, ref3: true });
});
