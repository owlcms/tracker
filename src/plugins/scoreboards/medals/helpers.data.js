import { getScoreboardData as getSharedScoreboardData } from '$lib/server/standard-scoreboard-helpers.js';
import { withMedalsBoard } from '$lib/server/owlcms-medals.js';

export function getScoreboardData(fopName = 'A', options = {}) {
	return withMedalsBoard(fopName, options, getSharedScoreboardData('medals', fopName, options));
}
