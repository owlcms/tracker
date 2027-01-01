import { competitionHub } from '$lib/server/competition-hub.js';
import { selectedTheme } from '$lib/server/board-themes.js';
import { extractTimers } from '$lib/server/timer-decision-helpers.js';
import config from './config.js';
import { currentView, inSelectedTheme, viewAddresses } from './views.js';

export { TEXTS } from './texts.js';

export function getScoreboardData(fopName, options = {}) {
	const fopUpdate = competitionHub.getFopUpdate({ fopName });
	const addresses = viewAddresses(selectedTheme() ? inSelectedTheme(options, config.options) : options, fopName);
	const { breakTimer } = extractTimers(fopUpdate);
	const view = currentView(fopUpdate, breakTimer);
	return { addresses, view: addresses[view] ? view : 'scoreboard' };
}

export default getScoreboardData;
