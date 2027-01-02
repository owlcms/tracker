/**
 * The celebration of a decision: the goodLift, noLift or newRecord of the theme of the scoreboard, in settings/themes/<theme>/assets.
 * It is a video, or an animated picture such as those of the video stream, where "Lorem Good" and the other placeholders are
 * replaced by the words of OWLCMS. A theme that has no file for a decision shows nothing.
 */
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { competitionHub } from '$lib/server/competition-hub.js';
import { themeAsset } from '$lib/server/theme-assets.js';
import { extractTimerAndDecisionState } from '$lib/server/timer-decision-helpers.js';
import { resolveVisibleDecisionVideo } from '$lib/celebrations-video-urls.js';

/** the placeholder of each celebration, and the text of OWLCMS that replaces it */
const WORDS = {
	goodLift: ['Lorem Good', 'JuryDialog.GoodLiftLabel', 'Good Lift'],
	noLift: ['Lorem No', 'JuryDialog.BadLiftLabel', 'No Lift'],
	newRecord: ['Lorem Record', 'Scoreboard.NewRecord', 'New Record!']
};
const VIDEOS = ['.webm', '.mp4'];
/** about what a capital letter takes of the height of the font, to make long words smaller */
const LETTER_WIDTH = 0.72;

/**
 * What the last decision of each platform said about records. OWLCMS can confirm a record some seconds after the lights, so a good
 * lift on a record attempt is celebrated as a new record at once. It is taken from the decision itself: the updates that follow
 * can already be about the next athlete.
 */
const recordAtDecision = new Map();
competitionHub.on?.('decision', ({ fop, decision }) => {
	if (decision?.type === 'FULL_DECISION') recordAtDecision.set(fop, decision.recordKind);
});

const escapeXml = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The picture with its words: one language, made smaller if they are wider than data-width, at data-y-alone */
export function withWords(svg, placeholder, words) {
	const attribute = (tag, name) => Number(tag.match(new RegExp(`\\s${name}="([\\d.]+)"`))?.[1]) || 0;
	const inText = new RegExp(`(<text\\b[^>]*>)\\s*${placeholder}( \\(second\\))?\\s*</text>`, 'gi');
	return svg.replace(inText, (match, tag, second) => {
		if (second) return '';
		const width = attribute(tag, 'data-width');
		const size = attribute(tag, 'font-size');
		const alone = attribute(tag, 'data-y-alone');
		let filled = alone ? tag.replace(/(\s)y="[\d.]+"/, `$1y="${alone}"`) : tag;
		const needed = words.length * size * LETTER_WIDTH;
		if (width && needed > width) filled = filled.replace(/font-size="[\d.]+"/, `font-size="${Math.floor((size * width) / needed)}"`);
		return `${filled}${escapeXml(words)}</text>`;
	});
}

const assetAddress = (theme, file) => `/local/css/${encodeURIComponent(theme)}/assets/${encodeURIComponent(basename(file))}`;

/** What to show for the decision that is visible on a platform, or null */
export function celebrationFor(fopName, options = {}) {
	if (String(options.celebrationVideos) === 'false') return null;
	const fopUpdate = competitionHub.getFopUpdate({ fopName });
	const { decision, displayMode } = extractTimerAndDecisionState(fopUpdate);
	let kind = resolveVisibleDecisionVideo(displayMode, decision);
	// a record is not in the state of the decision: the updates say it when it is confirmed, the decision when it was attempted
	if (kind === 'goodLift' && (fopUpdate?.recordKind === 'new' || ['attempt', 'new'].includes(recordAtDecision.get(fopName)))) kind = 'newRecord';
	const file = kind && themeAsset(options.theme, kind);
	if (!file) return null;

	const video = VIDEOS.includes(extname(file).toLowerCase());
	let src = assetAddress(options.theme, file);
	if (extname(file).toLowerCase() === '.svg') {
		const [placeholder, key, english] = WORDS[kind];
		const words = competitionHub.getTranslations?.({ locale: options.lang || options.language || 'en' })?.[key] || english;
		src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withWords(readFileSync(file, 'utf8'), placeholder, words))}`;
	}
	const background = themeAsset(options.theme, 'background');
	return {
		// what is celebrated, and not who: OWLCMS goes to the next athlete while the decision is still shown
		kind,
		video,
		src,
		background: background ? assetAddress(options.theme, background) : null
	};
}
