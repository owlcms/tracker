import { getScoreboardData as getSharedScoreboardData } from '$lib/server/standard-scoreboard-helpers.js';
import { copiedBoardFiles, withOwlcmsBoard } from '$lib/server/owlcms-board.js';

export function getScoreboardData(fopName = 'A', options = {}, { instance = null } = {}) {
	return withOwlcmsBoard('multi-age-groups', fopName, options, getSharedScoreboardData('multi-age-groups', fopName, options), instance);
}

/** a copy of an instance has its own style sheets */
export const copiedFiles = copiedBoardFiles('multi-age-groups');
