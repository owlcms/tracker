import { getScoreboardData as getSharedScoreboardData } from '$lib/server/standard-scoreboard-helpers.js';
import { copiedMedalsFiles, withMedalsBoard } from '$lib/server/owlcms-medals.js';

export function getScoreboardData(fopName = 'A', options = {}, { instance = null } = {}) {
	return withMedalsBoard(fopName, options, getSharedScoreboardData('medals', fopName, options), instance);
}

/** a copy of an instance has its own style sheets */
export const copiedFiles = copiedMedalsFiles;
