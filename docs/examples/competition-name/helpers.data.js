import { competitionHub } from '$lib/server/competition-hub.js';

/** What the page shows. OWLCMS sends the competition with its database; there is none until it connects. */
export function getScoreboardData() {
	const competition = competitionHub.getDatabaseState()?.competition;
	return { competitionName: competition?.name ?? '' };
}
