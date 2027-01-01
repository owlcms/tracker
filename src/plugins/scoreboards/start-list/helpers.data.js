import { getScoreboardData as getSharedScoreboardData } from '$lib/server/standard-scoreboard-helpers.js';
import { copiedBoardFiles, withOwlcmsBoard } from '$lib/server/owlcms-board.js';

export function getScoreboardData(fopName = 'A', options = {}, { instance = null } = {}) {
	return withOwlcmsBoard('start-list', fopName, options, getSharedScoreboardData('start-list', fopName, options), instance);
}

/** a copy of an instance has its own style sheets */
export const copiedFiles = copiedBoardFiles('start-list');
