import { competitionHub } from '$lib/server/competition-hub.js';
import { extractTimerAndDecisionState } from '$lib/server/timer-decision-helpers.js';

/**
 * What the page shows for one platform: the clock of the athlete and the clock of the break.
 * The wrapper page then keeps timer, breakTimer and displayMode up to date by itself.
 * displayMode is 'break' during a break, 'athlete' or 'decision' while lifting, and 'none' between sessions.
 */
export function getScoreboardData(fopName) {
	const fopUpdate = competitionHub.getFopUpdate({ fopName });
	if (!fopUpdate) {
		return { timer: null, breakTimer: null, displayMode: 'none' };
	}
	const { timer, breakTimer, displayMode } = extractTimerAndDecisionState(fopUpdate);
	return { timer, breakTimer, displayMode };
}
