/**
 * The Excel templates of a competition, in the files of its instance: the user can add, change and remove them. A picture named
 * background (svg, png or jpeg) in the same folder is drawn behind every card.
 */

import fs from 'fs';
import path from 'path';
import { isFileName } from '$lib/server/plugin-files.js';

/** @typedef {import('$lib/server/plugin-instances.js').Instance} Instance */

// the first one found is used
export const BACKGROUND_TYPES = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

const namesIn = (folder) => (fs.existsSync(folder) ? fs.readdirSync(folder) : []);

/** An .xlsx file name, without folders; Excel lock files (~$...) are excluded. */
const isTemplateName = (name) => isFileName(name) && /\.xlsx$/i.test(name);

/** The names of the templates, sorted. @param {Instance} instance */
export const listTemplates = ({ filesFolder }) => namesIn(filesFolder).filter(isTemplateName).sort((a, b) => a.localeCompare(b));

/** The path of a template, or null. @param {Instance} instance @param {string} name */
export function templateFile({ filesFolder }, name) {
	const file = path.join(filesFolder, String(name));
	return isTemplateName(name) && fs.existsSync(file) ? file : null;
}

/** The background picture, or null. @param {Instance} instance @returns {{ name: string, type: string, content: Buffer }|null} */
export function backgroundOf({ filesFolder }) {
	for (const [extension, type] of Object.entries(BACKGROUND_TYPES)) {
		const name = namesIn(filesFolder).find((entry) => entry.toLowerCase() === `background${extension}`);
		if (name) return { name, type, content: fs.readFileSync(path.join(filesFolder, name)) };
	}
	return null;
}
