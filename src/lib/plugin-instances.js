/** For the home page: the instances of the plugins that can have several, each with its own settings (config.instances). */

import { isOptionVisible } from './option-visibility.js';

/** the instances of a card: those that come with the plugin, in its order, those of the themes of the user, then those that the user made, by name */
export function instancesOf(scoreboards, card) {
	return scoreboards.filter((scoreboard) => scoreboard.instanceOf === card.type)
		.sort((a, b) => (a.standardInstance || Number.MAX_VALUE) - (b.standardInstance || Number.MAX_VALUE) || a.instanceName.localeCompare(b.instanceName, undefined, { numeric: true }));
}

/** the one chosen on the card, or else the one at the address of the plugin, or the first one; null when there is none */
export function chosenInstance(scoreboards, card, chosen) {
	const instances = instancesOf(scoreboards, card);
	const find = (type) => instances.find((instance) => instance.type === type);
	return find(chosen[card.type]) || find(card.mainInstance) || instances[0] || null;
}

/** what was chosen on the cards, without the scoreboards: another theme was selected for all of them */
export const withoutScoreboards = (scoreboards, chosen) => Object.fromEntries(Object.entries(chosen)
	.filter(([type]) => !scoreboards.find((card) => card.type === type)?.mainInstance));

/**
 * The name suggested for a copy of an instance: Copy of Grid, then Copy (2) of Grid when there is already one. The copy of a
 * copy is one more copy of the original.
 * @param {string} name the instance that is copied
 * @param {string[]} taken the names of the instances of the same card
 * @param {(original: string, number: number | string) => string} nameOf the name of the first copy, of the second one...
 */
export function copyName(name, taken, nameOf) {
	// the same texts, to find the original in the name of a copy
	const copies = [nameOf('\u0001', '\u0002'), nameOf('\u0001', 1)].map((text) => new RegExp(
		`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\u0001', '(?<original>.+)').replace('\u0002', '\\d+')}$`, 'i'
	));
	let original = name;
	for (let found = true; found;) {
		found = copies.map((copy) => copy.exec(original)?.groups.original).find(Boolean);
		original = found || original;
	}
	const used = new Set(taken.map((other) => other.toLowerCase()));
	let number = 1;
	while (used.has(nameOf(original, number).toLowerCase())) number++;
	return nameOf(original, number);
}

/** Whether a plugin has a page for each platform. */
export function usesPlatforms(scoreboard) {
	return scoreboard?.fopRequired !== false && !scoreboard?.standalone;
}

/** Whether some options are saved per platform (perPlatform): each platform then has a dialog for its own. */
export function hasPlatformSettings(scoreboard) {
	return usesPlatforms(scoreboard) && (scoreboard?.options || []).some((option) => option.perPlatform);
}

/** The platforms that have saved settings and are no longer in OWLCMS. `fops` is null when OWLCMS has not sent its platforms. */
export function removedPlatforms(scoreboard, fops) {
	if (!fops || !hasPlatformSettings(scoreboard)) return [];
	return (scoreboard.config?.savedPlatforms || []).filter((fop) => !fops.includes(fop));
}

/** The value of an option when nothing is saved for a platform. */
export const defaultOf = (option) => option.default ?? (option.type === 'boolean' ? false : '');

/** The options in the dialog of the platform `fop`: its own. Without `fop`, those of the plugin, or of one of its instances. */
export function optionsInDialog(scoreboard, fop = '') {
	const options = scoreboard?.options || [];
	if (!usesPlatforms(scoreboard)) return options;
	return options.filter((option) => (fop ? option.perPlatform : !option.perPlatform));
}

/**
 * What a dialog without any field says instead: 'managedByPlugin' when all its options are hidden, 'noSettings' when the plugin
 * declares none. '' when the dialog has something to show, or when the options are in the dialogs of the platforms.
 */
export function emptyDialogReason(scoreboard, fop = '') {
	if (!fop && scoreboard?.config?.uploads?.length > 0) return '';
	if (!scoreboard?.options?.length) return 'noSettings';
	const options = optionsInDialog(scoreboard, fop);
	return options.length > 0 && options.every((option) => option.hidden) ? 'managedByPlugin' : '';
}

/** The platforms that a dialog can open the page for; '' is for a page without a platform. */
export function platformsToOpen(scoreboard, fop, fops = []) {
	if (fop || !usesPlatforms(scoreboard)) return [fop || ''];
	return scoreboard.fopRequired === 'optional' ? [...fops, ''] : fops;
}

/** whether what is typed in a dialog is different from what is saved. A field that has never been filled is the same as an empty one. */
export function hasUnsavedChanges(options, values = {}, saved = {}) {
	return options.some(({ key }) => (values[key] ?? '') !== (saved[key] ?? ''));
}

/**
 * Whether what is chosen in the dialog is used by the next pages that are opened, saved or not, as long as the home page is not
 * loaded again. An instance without platforms, such as a competition of the credentials, goes back to what is saved.
 */
export const keepsChoices = (scoreboard) => !scoreboard?.instanceOf || usesPlatforms(scoreboard);

/** What was chosen and not saved. `saved` is what the dialog started from. Passwords are only used once they are saved. */
export function unsavedChoices(options = [], values = {}, saved = {}) {
	return Object.fromEntries(options.filter((option) => option.type !== 'password' && option.key in values && hasUnsavedChanges([option], values, saved))
		.map(({ key }) => [key, values[key]]));
}

/**
 * The sections of the home page whose instances are shared by all the cards. Only the scoreboards: their instances are the themes, which
 * New Theme creates for all of them. In the other sections, the instances of a card are its own.
 */
const SHARED_INSTANCES_SECTIONS = ['standard'];

/** Whether the card has the + button. Where the instances are shared, only a card that has none yet does: there is no other way to make one. */
export const canAddInstance = (card, scoreboard) => !scoreboard || !SHARED_INSTANCES_SECTIONS.includes(card.category);

/**
 * The sub-instances of a plugin (config.subInstances), or null when it has none with these values of its options. For a scoreboard, an
 * instance is a theme, and a sub-instance is a style. They share the settings of the instance, and each is only parameters in its address.
 */
export const subInstancesOf = (scoreboard, values) => {
	const subInstances = scoreboard?.config?.subInstances;
	return subInstances && isOptionVisible(subInstances, values) ? subInstances : null;
};

/**
 * The sub-instance that a card opens: the one chosen there, or else the one for all the cards that have the same choice, or the default.
 * @param {Record<string, string>} [forAll] by key, such as { style: 'public' }
 */
export const chosenSubInstance = (subInstances, chosen, forAll = {}) => [chosen, forAll[subInstances.key]].find((name) => subInstances.options.includes(name)) || subInstances.default;

/** Whether a value is given to the server. An empty text, choice, password or optional number is one: it replaces what is saved. */
export function isSent(option, value) {
	if (option?.type === 'number' && option.optional) return value !== undefined;
	if (value === undefined || value === null) return false;
	return value !== '' || Boolean(option && option.type !== 'number');
}
