/**
 * Credential templates.
 *
 * The templates that are used are those in the user's folder, plugins/credentials/templates/, where they can be
 * edited, added and removed. When there are none, the tracker puts the standard ones (templates/*.xlsx) there as it starts.
 *
 * Vite bundles plugin code, so the bundled XLSX files are imported as assets (?url).
 * In development the URL is the source path (/src/plugins/...); in a production
 * build it is a hashed asset under /_app/immutable/assets/ that SvelteKit copies
 * to build/client. The file is read from disk at either location.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { userPluginFolder } from '$lib/server/folders.js';

const bundledUrls = import.meta.glob('./templates/*.xlsx', { query: '?url', import: 'default', eager: true });

// file name (e.g. "Athletes_A4.xlsx") -> asset URL
const bundled = new Map(Object.entries(bundledUrls).map(([key, url]) => [path.basename(key), url]));

/** Folder of the templates. */
function templatesFolder() {
	return path.join(userPluginFolder('documents/credentials'), 'templates');
}

/** A plain .xlsx file name, without folders; Excel lock files (~$...) are excluded. */
export function isTemplateName(name) {
	return typeof name === 'string' && /^[^/\\:*?"<>|]+\.xlsx$/i.test(name) && !name.startsWith('.') && !name.startsWith('~$');
}

/** Names of the available templates, sorted. */
export function listTemplates() {
	try {
		return fs.readdirSync(templatesFolder()).filter(isTemplateName).sort((a, b) => a.localeCompare(b));
	} catch {
		return [];
	}
}

/** Put the standard templates in the user's folder, when it has no templates. */
export function createTemplates() {
	if (listTemplates().length > 0) return;
	for (const name of bundled.keys()) {
		const file = bundledFile(name);
		if (!file) throw new Error(`standard template ${name} not found`);
		saveTemplate(name, fs.readFileSync(file));
	}
}

function bundledFile(name) {
	const url = bundled.get(name);
	if (!url) return null;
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

/** Path of a template, or null. */
export function templateFile(name) {
	if (!isTemplateName(name)) return null;
	const file = path.join(templatesFolder(), name);
	return fs.existsSync(file) ? file : null;
}

/**
 * Read a template.
 * @param {string} name - file name, e.g. "Athletes_A4.xlsx"
 * @returns {{ buffer: Buffer, file: string, mtimeMs: number }}
 */
export function readTemplate(name) {
	const file = templateFile(name);
	if (!file) throw new Error(`Credentials template "${name}" not found`);
	return { buffer: fs.readFileSync(file), file, mtimeMs: fs.statSync(file).mtimeMs };
}

/** Save a template, replacing any previous version. */
export function saveTemplate(name, buffer) {
	if (!isTemplateName(name)) throw new Error(`Invalid template name "${name}"`);
	const dir = templatesFolder();
	fs.mkdirSync(dir, { recursive: true });
	const file = path.join(dir, name);
	const temporary = `${file}.${process.pid}.tmp`;
	fs.writeFileSync(temporary, buffer);
	fs.renameSync(temporary, file);
	return file;
}
