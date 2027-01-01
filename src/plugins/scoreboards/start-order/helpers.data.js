/**
 * Session Results Scoreboard - Server-side helpers
 * 
 * Uses shared standard scoreboard implementation with 'startOrder' data source
 * Athletes are sorted by standard order (category, lot number)
 */

import { 
	getScoreboardData as getSharedScoreboardData,
	getDatabaseState,
	getFopUpdate,
	getTopAthletes,
	getTeamRankings,
	getAthletesByCategory,
	getLiftingOrder,
	getCompetitionStats
} from '$lib/server/standard-scoreboard-helpers.js';
import { copiedBoardFiles, withOwlcmsBoard } from '$lib/server/owlcms-board.js';

/**
 * Get formatted scoreboard data for SSR/API (SERVER-SIDE ONLY)
 * Uses startOrderAthletes from UPDATE message (standard order: category, lot number)
 */
export function getScoreboardData(fopName = 'A', options = {}, { instance = null } = {}) {
	return withOwlcmsBoard('session-results', fopName, options, getSharedScoreboardData('session-results', fopName, options), instance);
}

/** a copy of an instance has its own style sheets */
export const copiedFiles = copiedBoardFiles('session-results');

// Re-export shared functions for backwards compatibility
export { getDatabaseState, getFopUpdate, getTopAthletes, getTeamRankings, getAthletesByCategory, getLiftingOrder, getCompetitionStats };
