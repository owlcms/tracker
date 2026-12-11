/**
 * Credential templates.
 *
 * The plugin bundles default templates (templates/*.xlsx). Templates that are
 * uploaded, or opened for editing, are kept in the tracker local folder, in
 * local/credentials/; a template there replaces the bundled one with the same name.
 *
 * Vite bundles plugin code, so the bundled XLSX files are imported as assets (?url).
 * In development the URL is the source path (/src/plugins/...); in a production
 * build it is a hashed asset under /_app/immutable/assets/ that SvelteKit copies
 * to build/client. The file is read from disk at either location.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { competitionHub } from '$lib/server/competition-hub.js';

const bundledUrls = import.meta.glob('./templates/*.xlsx', { query: '?url', import: 'default', eager: true });

// file name (e.g. "Athletes_A4.xlsx") -> asset URL
const bundled = new Map(Object.entries(bundledUrls).map(([key, url]) => [path.basename(key), url]));

/** Folder of the uploaded and edited templates. */
export function localTemplatesDir() {
	const base = competitionHub.getLocalFilesDir ? competitionHub.getLocalFilesDir() : path.join(process.cwd(), 'local');
	return path.join(base, 'credentials');
}

/** A plain .xlsx file name, without folders; Excel lock files (~$...) are excluded. */
export function isTemplateName(name) {
	return typeof name === 'string' && /^[^/\\:*?"<>|]+\.xlsx$/i.test(name) && !name.startsWith('.') && !name.startsWith('~$');
}

function localTemplateNames() {
	try {
		return fs.readdirSync(localTemplatesDir()).filter(isTemplateName);
	} catch {
		return [];
	}
}

/** Names of the available templates, bundled and local, sorted. */
export function listTemplates() {
	return [...new Set([...bundled.keys(), ...localTemplateNames()])].sort((a, b) => a.localeCompare(b));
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

/** Path of a template: the local one if present, else the bundled one, else null. */
export function templateFile(name) {
	if (!isTemplateName(name)) return null;
	const local = path.join(localTemplatesDir(), name);
	if (fs.existsSync(local)) return local;
	return bundledFile(name);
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

/** Save a template in the local folder, replacing any previous version. */
export function saveTemplate(name, buffer) {
	if (!isTemplateName(name)) throw new Error(`Invalid template name "${name}"`);
	const dir = localTemplatesDir();
	fs.mkdirSync(dir, { recursive: true });
	const file = path.join(dir, name);
	const temporary = `${file}.${process.pid}.tmp`;
	fs.writeFileSync(temporary, buffer);
	fs.renameSync(temporary, file);
	return file;
}

/** Local copy of a template, made from the bundled one if needed, so that it can be edited. */
export function localTemplateCopy(name) {
	const local = path.join(localTemplatesDir(), name);
	if (fs.existsSync(local)) return local;
	const { buffer } = readTemplate(name);
	return saveTemplate(name, buffer);
}
