/**
 * The Excel templates of a competition, in its files/ folder: the user can add, change and remove them. A picture named
 * background (svg, png or jpeg) in the same folder is drawn behind every card.
 *
 * Those that a new competition starts with are in template/. Vite bundles plugin code, so the XLSX files are imported as
 * assets (?url). In development the URL is the source path (/src/plugins/...); in a production build it is a hashed asset
 * under /_app/immutable/assets/ that SvelteKit copies to build/client. The file is read from disk at either location.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isFileName, savePluginFile } from '$lib/server/plugin-files.js';
import standardBackground from './template/background.svg?raw';

const bundledUrls = import.meta.glob('./template/*.xlsx', { query: '?url', import: 'default', eager: true });

// file name (e.g. "Athletes_A4.xlsx") -> asset URL
const bundled = new Map(Object.entries(bundledUrls).map(([key, url]) => [path.basename(key), url]));

// the first one found is used
const BACKGROUND_TYPES = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

/** An .xlsx file name, without folders; Excel lock files (~$...) are excluded. */
export function isTemplateName(name) {
	return isFileName(name) && /\.xlsx$/i.test(name);
}

const sorted = (names) => names.filter(isTemplateName).sort((a, b) => a.localeCompare(b));

/** The files that the credentials of a new competition start with, from template/. */
export function templateEntries() {
	return [
		...sorted([...bundled.keys()]).map((name) => ({ name: `files/${name}`, content: fs.readFileSync(bundledFile(bundled.get(name))) })),
		{ name: 'files/background.svg', content: Buffer.from(standardBackground) }
	];
}

/**
 * @typedef {object} TemplateFiles
 * @property {string} folder where they are
 * @property {() => string[]} list names of the templates, sorted
 * @property {(name: string) => string|null} fileOf path of a template
 * @property {() => { name: string, type: string, content: Buffer }|null} background
 */

/** The files of a competition. @returns {TemplateFiles} */
export function competitionFiles(folder) {
	const names = () => (fs.existsSync(folder) ? fs.readdirSync(folder) : []);
	return {
		folder,
		list: () => sorted(names()),
		fileOf: (name) => {
			const file = path.join(folder, String(name));
			return isTemplateName(name) && fs.existsSync(file) ? file : null;
		},
		background: () => {
			for (const [extension, type] of Object.entries(BACKGROUND_TYPES)) {
				const name = names().find((entry) => entry.toLowerCase() === `background${extension}`);
				if (name) return { name, type, content: fs.readFileSync(path.join(folder, name)) };
			}
			return null;
		}
	};
}

/**
 * Use an uploaded picture as the background of a competition, whatever its name. It replaces the previous one, which can be
 * of another type, only when the user has confirmed.
 */
export function saveBackground(folder, { fileName, content, overwrite }) {
	const extension = path.extname(fileName).toLowerCase();
	const isBackground = (name) => Object.keys(BACKGROUND_TYPES).some((type) => name.toLowerCase() === `background${type}`);
	const previous = fs.existsSync(folder) ? fs.readdirSync(folder).filter(isBackground) : [];
	const name = `background${extension}`;
	const types = Object.keys(BACKGROUND_TYPES);
	if (types.includes(extension) && previous.length > 0 && overwrite !== true) {
		return { success: false, error: 'file_exists', confirmMessage: 'Replace the background picture?' };
	}
	const result = savePluginFile({ folder, fileName: name, content, overwrite, types });
	if (!result.success) return result;
	// a name in capitals can be the same file
	for (const other of previous.filter((file) => file.toLowerCase() !== name)) fs.rmSync(path.join(folder, other));
	return { success: true, message: `${fileName} is now the background` };
}

/** The path of a bundled file, given its asset URL. */
function bundledFile(url) {
	const relative = decodeURIComponent(url.split('?')[0]).replace(/^\/+/, '');
	const candidates = [path.join(process.cwd(), relative), path.join(process.cwd(), 'build', 'client', relative)];
	// Walk up from this module (build/server/chunks/...) to find client/ or server/ next to it
	let dir = path.dirname(fileURLToPath(import.meta.url));
	for (let i = 0; i < 6; i++) {
		candidates.push(path.join(dir, 'client', relative), path.join(dir, 'server', relative), path.join(dir, relative));
		dir = path.dirname(dir);
	}
	return candidates.find((file) => fs.existsSync(file)) || null;
}
