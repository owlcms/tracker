import { competitionHub } from '$lib/server/competition-hub.js';
import { isVideo } from '$lib/scoreboard-themes.js';
import { extractTimers } from '$lib/server/timer-decision-helpers.js';
import { celebrationFor } from './celebration.js';
import { currentView, viewAddresses } from './views.js';

export { TEXTS } from './texts.js';

export function getScoreboardData(fopName, options = {}) {
	const fopUpdate = competitionHub.getFopUpdate({ fopName });
	const addresses = viewAddresses(options, fopName);
	const { breakTimer } = extractTimers(fopUpdate);
	const view = currentView(fopUpdate, breakTimer);
	const shown = addresses[view] ? view : 'scoreboard';
	return {
		addresses,
		view: shown,
		video: isVideo(options),
		celebration: shown === 'scoreboard' ? celebrationFor(fopName, options) : null,
		celebrationMuted: String(options.videoMuted) !== 'false'
	};
}

export default getScoreboardData;
