/**
 * The logos, backgrounds and videos of the themes, in settings/themes/<theme>/assets. They have the same names in all the themes, those
 * that the designers of the video stream use, so that a scoreboard or a plugin finds the ones of the theme that it is given:
 *
 *   logoLeft, logoRight, logoMain, logoCeremonies, logoFooter, background, sponsorsFooter, sponsorsFull, welcome, countdown,
 *   goodLift, noLift, newRecord, replay
 *
 * The type is free: logoLeft.svg or logoLeft.png. A theme can have other files, which only its own style sheets name.
 */

import { existsSync, readdirSync } from 'node:fs';
import { extname, join, parse } from 'node:path';
import { bundledFile } from './bundled-file.js';
import { cacheFolder, themesFolder } from './folders.js';
import { isFileName } from './plugin-files.js';

export const assetsFolder = (theme) => join(themesFolder(), theme, 'assets');

/** The same for a theme given by a setting, for a plugin that looks in the folder itself or saves files there: null when there is no such theme. */
export const assetsFolderOf = (theme) => (isFileName(theme) && existsSync(join(themesFolder(), theme)) ? assetsFolder(theme) : null);

/** when there are several files for a name, the first type is used: a video before a picture */
const TYPES = ['.webm', '.mp4', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif'];

/** The logos that OWLCMS can have in local/logos, for a theme that does not have its own: the first that is found */
const OWLCMS_LOGOS = { logoLeft: ['header_left', 'left'], logoRight: ['header_right', 'right'], logoFooter: ['footer_left'] };
/** and those that the boards come with */
const BOARD_LOGOS = { logoLeft: 'left.png', logoRight: 'right.png' };

/** the file with this name in a folder, whatever its type */
function fileNamed(folder, name) {
	if (!existsSync(folder)) return null;
	const typeOf = (file) => TYPES.indexOf(extname(file).toLowerCase());
	const [found] = readdirSync(folder).filter((file) => parse(file).name === name && typeOf(file) >= 0).sort((a, b) => typeOf(a) - typeOf(b));
	return found ? join(folder, found) : null;
}

/**
 * The file of a theme for a logo, a background or a video, or null.
 * @param {string} theme
 * @param {string} name such as logoLeft, or logoLeft.png. When there is none of this type, another one is used.
 */
export function themeAsset(theme, name) {
	if (!isFileName(theme) || !isFileName(name)) return null;
	const folder = assetsFolder(theme);
	if (existsSync(join(folder, name))) return join(folder, name);
	const wanted = TYPES.includes(extname(name).toLowerCase()) ? parse(name).name : name;
	const own = fileNamed(folder, wanted);
	if (own) return own;
	for (const logo of OWLCMS_LOGOS[wanted] ?? []) {
		const received = fileNamed(join(cacheFolder(), 'logos'), logo);
		if (received) return received;
	}
	return BOARD_LOGOS[wanted] ? bundledFile(`owlcms-board/logos/${BOARD_LOGOS[wanted]}`) : null;
}
