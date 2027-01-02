/**
 * The instances that the scoreboards have for the themes of the user: one for each theme, next to those of the themes that come
 * with the tracker, so that a theme can be used without making copies. As for these, a folder is created in settings/<plugin> only
 * when something is saved.
 */

import { messageText } from '../message-texts.js';
import { isOwlcmsTheme } from '../scoreboard-themes.js';
import { createTheme, customThemes } from './board-themes.js';
import { instanceFolderName, savedValue } from './plugin-instances.js';

const themeOf = ({ options = [] }) => options.find(({ key }) => key === 'theme')?.default;

/**
 * The instances for the themes of the user, as in the standardInstances of a config.js.
 * An instance that the user made, with the same name and another theme, stays as it is: there is then none for the theme.
 * @param {string} plugin the first part of the addresses of the instances
 * @param {object} config the configuration of the scoreboard. Without an option for the themes, there are none.
 * @returns {{ instances: object[], refused: Array<{ theme: string, message: string }> }}
 */
export function themeInstancesOf(plugin, config) {
	const instances = [];
	const refused = [];
	if (!config.options?.some((option) => option.customThemes)) return { instances, refused };
	const standard = config.standardInstances || [];
	for (const theme of customThemes()) {
		const folder = instanceFolderName(theme);
		const other = [...standard, ...instances].find((instance) => instance.folder === folder);
		if (other) {
			refused.push({ theme, message: `the address of this theme is already that of "${other.name}". Give another name to its folder` });
			continue;
		}
		if (![undefined, theme].includes(savedValue(plugin, folder, 'theme'))) continue;
		// it starts with the same options as the themes that come with the tracker
		const { options = [] } = standard.find((instance) => isOwlcmsTheme(themeOf(instance))) || {};
		instances.push({ folder, name: theme, ofTheme: true, version: theme, options: [{ key: 'theme', default: theme, hidden: true }, ...options.filter(({ key }) => key !== 'theme')] });
	}
	return { instances, refused };
}

/** Make a theme, unless its address is that of another one: see createTheme */
export function createListedTheme(typed, theme) {
	const folder = instanceFolderName(typed);
	const other = ['default', ...customThemes()].find((name) => instanceFolderName(name) === folder);
	return other ? { success: false, message: messageText('NameUsed', other) } : createTheme(typed, theme);
}
