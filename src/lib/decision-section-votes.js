/**
 * The votes shown in the decision section of a scoreboard: the circles of the jury, and the lights of the referees when they
 * vote again in a seven-person panel. Browser and server safe.
 *
 * OWLCMS sends the votes ready to be shown, in decisionState: "empty", "voted" (hidden until all have voted), "white" or "red".
 * It clears them when the attempt board does. The decision section stays longer, so each scoreboard keeps what it shows until
 * its section closes, as the scoreboards of OWLCMS do (DecisionBlockState).
 */

const isLit = (cells) => (cells || []).some((cell) => cell !== 'empty');
const cleared = (cells) => (cells || []).map(() => 'empty');

function nextVotes(kept, { decisionBlock, decisionState, initialJury }) {
	const athleteKey = decisionBlock.athlete?.key ?? null;
	const isReviewed = (key) => athleteKey === null || String(key) === String(athleteKey);
	const jury = decisionState?.jury || [];
	const sent = Boolean(decisionState) && isReviewed(decisionState.athleteKey);
	const earlier = kept && String(kept.athleteKey) === String(athleteKey) ? kept : null;
	const votes = (phase, cells, referees = null) => ({ phase, athleteKey, jury: cells, referees });

	if (decisionBlock.state === 'decision') {
		if (sent && !decisionState.down && (decisionState.visible || isLit(jury))) return votes('decision', jury);
		if (earlier?.phase === 'decision') return earlier;
		// the page was opened after the attempt board was cleared
		return votes('decision', initialJury?.jury?.length && isReviewed(initialJury.athleteKey) ? initialJury.jury : cleared(jury));
	}

	if (decisionBlock.verdict) {
		// the jury decided without a review: OWLCMS does not show the circles
		if (!decisionBlock.deliberationType) return votes('verdict', []);
		if (earlier && earlier.phase !== 'decision') return { ...earlier, phase: 'verdict' };
		return votes('verdict', sent && isLit(jury) ? jury : []);
	}

	// A review: what is sent is what led to it, then the new vote. It is cleared when the vote is cancelled.
	if (!sent) return votes('review', cleared(jury));
	return votes('review', jury, decisionState.visible && decisionState.panelProcedure === true ? decisionState.refs : null);
}

/**
 * The votes for one scoreboard, which are kept between the updates.
 * @returns {(state: { active: boolean, showJury: boolean, decisionBlock: object, decisionState: object, initialJury: object })
 *   => { jury: string[], referees: string[]|null }} `active`: the section shows a decision or a review. `showJury`: the votes are
 *   public. `initialJury`: the completed vote on the lift, kept by the hub. In the answer, `referees` is null when the
 *   lights are those of the original decision.
 */
export function createDecisionSectionVotes() {
	let kept = null;
	return ({ active, showJury, ...state }) => {
		kept = active && showJury && state.decisionBlock ? nextVotes(kept, state) : null;
		return { jury: kept?.jury || [], referees: kept?.referees || null };
	};
}
