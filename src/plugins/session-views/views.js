import { normalizeScoreboardUrl } from '../../lib/celebrations-scoreboard-url.js';
import { isCountingDown } from '../../lib/owlcms-board/board-state.js';
import { isPublic, isVideo } from '../../lib/scoreboard-themes.js';

/** the views, and the option that has the address of each */
const ADDRESSES = { scoreboard: 'scoreboardUrl', startList: 'startListUrl', medals: 'medalsUrl' };

/**
 * The address of a view for a platform: /displays is in OWLCMS, and the other pages are in the tracker.
 * Those of the tracker are for the room, unless the page is for the video stream.
 * @param {{ language?: string, theme?: string, video?: boolean, forPublic?: boolean }} [options] those of the page. The theme is for an address that has none: /rankings
 */
export function frameAddress(address, fopName, { language, theme, video = false, forPublic = false } = {}) {
	const text = String(address || '').trim();
	const ofOwlcms = /^\/(displays|proxy)(?=[/?]|$)/.test(text);
	const url = text.startsWith('/') && !text.startsWith('//') && !ofOwlcms ? text : normalizeScoreboardUrl(text);
	if (!url) return '';
	const [page, query = ''] = url.split('?');
	const params = new URLSearchParams(query);
	// another site has its own parameters
	if (url.startsWith('/')) {
		if (!params.has('fop')) params.set('fop', fopName);
		if (!ofOwlcms && !params.has('lang') && language) params.set('lang', language);
		if (!ofOwlcms && !params.has('theme') && theme && /^\/[^/]+\/?$/.test(page)) params.set('theme', theme);
		if (video && !params.has('video')) params.set('video', 'true');
		if (!video && (forPublic || !ofOwlcms) && !params.has('public') && !params.has('video')) params.set('public', 'true');
	}
	return params.size > 0 ? `${page}?${params}` : page;
}

/**
 * The options when a theme is selected for all the scoreboards, or is in the address of the page: the addresses that the user did not change are without their theme.
 * @param {object[]} declared the options in config.js
 */
export function inSelectedTheme(options, declared) {
	const unchanged = declared.filter(({ key, default: address }) => Object.values(ADDRESSES).includes(key) && options[key] === address);
	return { ...options, ...Object.fromEntries(unchanged.map(({ key, default: address }) => [key, address.replace(/\/[^/]+$/, '')])) };
}

/** The addresses of the views that are used. They have the video=true or the public=true of the page. */
export function viewAddresses(options, fopName) {
	const shared = { language: options.lang || options.language, theme: options.theme, video: isVideo(options), forPublic: isPublic(options) };
	return Object.fromEntries(Object.entries(ADDRESSES)
		.map(([view, key]) => [view, frameAddress(options[key], fopName, shared)])
		.filter(([, address]) => address));
}

/**
 * Which view to show. The rules are those of the public scoreboard of OWLCMS: see PublicScoreboardPage.reconcileDisplayLocked.
 * @returns {'scoreboard'|'startList'|'medals'}
 */
export function currentView(fopUpdate, breakTimer) {
	const { fopState, breakType, ceremonyEventType, sessionName } = fopUpdate || {};
	const ceremonyType = ceremonyEventType === 'ceremonyDone' ? null : fopUpdate?.ceremonyType;
	if (ceremonyType === 'MEDALS') return 'medals';
	if (!sessionName) return 'scoreboard';
	const beforeIntroduction = fopState === 'BREAK' && breakType === 'BEFORE_INTRODUCTION';
	const waitingForCountdown = fopState === 'BREAK' && breakType === 'FIRST_SNATCH' && !isCountingDown(breakTimer);
	return beforeIntroduction || ceremonyType === 'INTRODUCTION' || waitingForCountdown ? 'startList' : 'scoreboard';
}
