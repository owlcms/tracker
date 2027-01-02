import { competitionHub } from '$lib/server/competition-hub.js';
import { isVideo } from '$lib/scoreboard-themes.js';
import { selectedTheme } from '$lib/server/board-themes.js';
import { extractTimers } from '$lib/server/timer-decision-helpers.js';
import config from './config.js';
import { currentView, inSelectedTheme, viewAddresses } from './views.js';

export { TEXTS } from './texts.js';

export function getScoreboardData(fopName, options = {}) {
	const fopUpdate = competitionHub.getFopUpdate({ fopName });
	const addresses = viewAddresses(options.theme || selectedTheme() ? inSelectedTheme(options, config.options) : options, fopName);
	const { breakTimer } = extractTimers(fopUpdate);
	const view = currentView(fopUpdate, breakTimer);
	return { addresses, view: addresses[view] ? view : 'scoreboard', video: isVideo(options) };
}

export default getScoreboardData;
