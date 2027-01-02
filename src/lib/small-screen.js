/** The screen of a laptop: 1366 x 768 */
const LAPTOP = { long: 1366, short: 768 };

/**
 * Whether the page is on a phone or a small tablet: it is used by touch, and its screen is smaller than that of a laptop. A scoreboard whose address
 * does not name a theme then has the one that adapts to the screen.
 *
 * Only the browser knows it: most iPads say to the server that they are Macs. The size alone is not enough, because many televisions report a small
 * one. It is that of the whole screen, and not of the window, so that turning the device changes nothing.
 * @param {Window} [view]
 */
export function isSmallTouchScreen(view = window) {
	const { width, height } = view.screen;
	return view.matchMedia('(pointer: coarse)').matches && (Math.max(width, height) < LAPTOP.long || Math.min(width, height) < LAPTOP.short);
}
