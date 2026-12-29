import { competitionHub } from '$lib/server/competition-hub.js';

/** What the page shows for one platform: the current athlete, or nothing during a break and between sessions. */
export function getScoreboardData(fopName) {
	const lifting = competitionHub.getFopUpdate({ fopName })?.mode === 'CURRENT_ATHLETE';
	const athlete = lifting ? competitionHub.getCurrentAthlete({ fopName }) : null;
	return { athlete: athlete && { name: athlete.fullName, team: athlete.teamName } };
}
