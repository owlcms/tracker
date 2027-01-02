import { normalizeScoreboardUrl } from '../../lib/celebrations-scoreboard-url.js';
import { isCountingDown } from '../../lib/owlcms-board/board-state.js';
import { styleIn } from '../../lib/scoreboard-themes.js';

/** the views, and the option that has the address of each */
const ADDRESSES = { scoreboard: 'scoreboardUrl', startList: 'startListUrl', medals: 'medalsUrl' };

/**
 * The address of a view for a platform: /displays is in OWLCMS, and the other pages are in the tracker.
 * The pages of the tracker have the theme and the style of this one, unless their address has its own, or is that of an instance, such as
 * /rankings/main-hall, which can have them pinned. On the video stream, all are transparent.
 * @param {{ language?: string, theme?: string, style?: string }} [look] those of the page
 */
export function frameAddress(address, fopName, { language, theme, style } = {}) {
	const text = String(address || '').trim();
	const ofOwlcms = /^\/(displays|proxy)(?=[/?]|$)/.test(text);
	const url = text.startsWith('/') && !text.startsWith('//') && !ofOwlcms ? text : normalizeScoreboardUrl(text);
	if (!url) return '';
	const [page, query = ''] = url.split('?');
	const params = new URLSearchParams(query);
	// another site has its own parameters
	if (!url.startsWith('/')) return params.size > 0 ? `${page}?${params}` : page;
	if (!params.has('fop')) params.set('fop', fopName);
	const ownStyle = styleIn(Object.fromEntries(params));
	if (ofOwlcms) {
		// OWLCMS has its own setting for the grid
		if (style === 'transparent' && !params.has('video')) params.set('video', 'true');
		else if (style === 'public' && !ownStyle) params.set('public', 'true');
	} else {
		if (!params.has('lang') && language) params.set('lang', language);
		const ofInstance = !/^\/[^/]+\/?$/.test(page);
		if (!ofInstance && !params.has('theme') && theme) params.set('theme', theme);
		if (style && !ownStyle && (!ofInstance || style === 'transparent')) params.set('style', style);
	}
	return `${page}?${params}`;
}

/** The addresses of the views that are used. They have the look of the page. */
export function viewAddresses(options, fopName) {
	const shared = { language: options.lang || options.language, theme: options.theme, style: styleIn(options) };
	return Object.fromEntries(Object.entries(ADDRESSES)
		.map(([view, key]) => [view, frameAddress(options[key], fopName, shared)])
		.filter(([, address]) => address));
}

/** The addresses for a page that never expires, such as one in OBS: those of the tracker never do either */
export const withoutExpiry = (addresses) => Object.fromEntries(Object.entries(addresses || {}).map(([view, address]) => [
	view, /^\/(?!proxy\/)/.test(address) && !/[?&]noExpiry\b/.test(address) ? `${address}${address.includes('?') ? '&' : '?'}noExpiry=true` : address
]));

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
