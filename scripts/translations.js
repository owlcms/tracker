#!/usr/bin/env node

/**
 * Prepares the translations. Run it after an English text of the tracker or of a plugin is added or changed.
 *
 *   npm run translations                    uses the OWLCMS repository in ../../owlcms_70
 *   npm run translations -- plugins/MyOwn   only for that folder of plugins; creates its translations.xlsx the first time.
 *                                           The OWLCMS repository is not needed.
 *   OWLCMS_DIR=<folder> npm run translations
 *
 * - For the tracker and the plugins that are part of it, the translations are in the sheet of OWLCMS. The English texts are
 *   compared with translation4.csv, and those that are missing there, or different, are written in tracker-home.tsv next to it,
 *   with the columns of translation4.csv. The maintainer reviews the file and imports it in the sheet.
 * - For the plugins in plugins/, the translations are in a translations.xlsx of their own, one for each folder of plugins/, which
 *   is delivered with them. The texts that are missing are added to it. Nothing is ever removed from it.
 *
 * The translations already in these files are kept, so it can be run again at any time.
 *
 * THIS SCRIPT DOES NOT TRANSLATE. Claude fills the empty columns, from its knowledge of each language and of the management
 * of Olympic Weightlifting competitions, with the terms that translation4.csv already uses for that language (platform,
 * session, clock, decision, no lift, ranking...). A literal translation, a dictionary or a translation service must not be
 * used. See the update-translations skill of OWLCMS.
 *
 * It also updates src/lib/server/waiting-texts.json, the message that the tracker shows while OWLCMS is not connected.
 */

import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs';
import { basename, dirname, join, relative, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import ExcelJS from 'exceljs';
import { CATEGORY_TEXTS, HOME_TEXTS, OWLCMS_TEXTS, WAITING_KEY, cardKeys } from '../src/lib/home-texts.js';
import { MESSAGE_TEXTS } from '../src/lib/message-texts.js';
import { EXISTING_TEXTS, OPTION_PREFIX, mapDialogTexts } from '../src/lib/option-texts.js';

const TRACKER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TRANSLATIONS_FILE = 'translations.xlsx';
// columns of the sheet that are not real languages: they hold line numbers
const NOT_LANGUAGES = ['ia', 'io'];
// the tracker shows these in English: their columns get the English text
const ENGLISH_ONLY = ['ar', 'he'];
// these are completed by their base language, or are not real languages
const NOT_FILLED = ['en', 'en_US', 'en_CA', 'en_AU', 'es_419', 'fr_CA', 'fr_FR', 'ar', 'he', ...NOT_LANGUAGES];

/** the rows of a CSV file; a field in quotes can have commas, line breaks and doubled quotes */
export function parseCsv(text) {
	const rows = [];
	let row = [];
	let field = '';
	let quoted = false;
	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (quoted) {
			if (char !== '"') field += char;
			else if (text[i + 1] === '"') { field += '"'; i++; }
			else quoted = false;
		} else if (char === '"' && field === '') quoted = true;
		else if (char === ',') { row.push(field); field = ''; }
		else if (char === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
		else field += char;
	}
	if (field !== '' || row.length > 0) rows.push([...row, field]);
	return rows;
}

/** by key, the texts by language */
export function byKey([header, ...rows]) {
	return new Map(rows.filter(([key]) => key)
		.map((row) => [row[0], Object.fromEntries(header.slice(1).map((locale, index) => [locale, row[index + 1] ?? '']))]));
}

// the sheet has \u00A0 and the like
const plain = (text) => String(text ?? '').replace(/\\u([0-9A-Fa-f]{4})/g, (_, code) => String.fromCharCode(parseInt(code, 16))).trim();

/**
 * The rows of the TSV file: the texts that the sheet does not have, or has with another English. `drafts` are the
 * translations already written in the TSV file.
 */
export function rowsToTranslate(texts, sheet, drafts = new Map()) {
	const rows = new Map();
	for (const [key, english] of texts) {
		const current = sheet.get(key);
		if (current && plain(current.en) === english) continue;
		rows.set(key, { ...current, ...drafts.get(key), en: english });
	}
	return rows;
}

const SKIPPED_FOLDERS = ['node_modules', 'custom', 'tests'];

function filesNamed(name, folder) {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) return SKIPPED_FOLDERS.includes(entry.name) ? [] : filesNamed(name, path);
		return entry.name === name ? [path] : [];
	}).sort();
}

/**
 * The texts of an options dialog, by key. The keys are made from the names of the options. The same English has the same key:
 * the one that it has in `known` (key -> English), or else a new one.
 * @param {Map<string, string>} texts they are added to these
 */
export function addDialogTexts(texts, type, config, known = new Map()) {
	const keys = new Map([...known, ...texts].filter(([key]) => key.startsWith(OPTION_PREFIX)).map(([key, english]) => [english, key]));
	mapDialogTexts(config, (english, name) => {
		// OWLCMS already has it, or it is not a word: SMHF, 2020
		if (Object.hasOwn(EXISTING_TEXTS, english) || !/\p{Ll}/u.test(english)) return english;
		let key = keys.get(english);
		if (!key) {
			key = OPTION_PREFIX + name;
			// an option can have another text in another plugin
			if (texts.has(key) || known.has(key)) key = `${OPTION_PREFIX}${name}.${type}`;
			if (texts.has(key)) throw new Error(`${type}: two texts for ${key}`);
			keys.set(english, key);
		}
		texts.set(key, english);
		return english;
	});
}

/** The texts of the plugins in a folder, by key; and the keys that must already be in the sheet of OWLCMS */
async function pluginTexts(folder, known) {
	const texts = new Map();
	const existing = new Map();
	const configs = [];
	for (const file of filesNamed('config.js', folder)) configs.push([basename(dirname(file)), (await import(pathToFileURL(file).href)).default]);
	// a key is free again when its English is no longer used: a text that has changed gets it back
	const used = new Set();
	for (const [, config] of configs) mapDialogTexts(config, (english) => { used.add(english); return english; });
	known = new Map([...known].filter(([, english]) => used.has(english)));
	for (const [type, config] of configs) {
		const keys = cardKeys(type, config);
		(config.nameKey ? existing : texts).set(keys.name, config.name);
		texts.set(keys.description, config.description);
		addDialogTexts(texts, type, config, known);
	}
	for (const file of filesNamed('texts.js', folder)) {
		const { TEXTS = {} } = await import(pathToFileURL(file).href);
		for (const [key, english] of Object.entries(TEXTS)) if (!Object.hasOwn(EXISTING_TEXTS, english)) texts.set(key, english);
	}
	return { texts, existing };
}

const englishOf = (rows) => new Map(Array.from(rows, ([key, row]) => [key, plain(row.en)]));

/** the texts that the tracker adds to the sheet, by key; and the keys that must already be there */
async function trackerTexts(known) {
	const { texts: own, existing: names } = await pluginTexts(join(TRACKER, 'src/plugins'), known);
	const texts = new Map(Object.entries({ ...HOME_TEXTS, ...MESSAGE_TEXTS }));
	const existing = new Map([...Object.entries(OWLCMS_TEXTS), ...names]);
	for (const { key, english } of Object.values(CATEGORY_TEXTS)) {
		if (key.startsWith('Tracker.Category.')) texts.set(key, english);
		else if (!key.startsWith('Tracker.Card.')) existing.set(key, english);
	}
	for (const [key, english] of own) texts.set(key, english);
	for (const key of Object.values(EXISTING_TEXTS)) if (!texts.has(key) && !existing.has(key)) existing.set(key, null);
	return { texts, existing };
}

/** Add the texts that are missing to the translations.xlsx of a folder of plugins. `sheet` can have translations for them. */
async function updatePluginFile(folder, languages, sheet, usedByTracker) {
	const file = join(folder, TRANSLATIONS_FILE);
	const workbook = new ExcelJS.Workbook();
	if (existsSync(file)) await workbook.xlsx.readFile(file);
	const page = workbook.worksheets[0] || workbook.addWorksheet('translations', { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });
	if (page.rowCount === 0) {
		page.addRow(['key', ...languages]).font = { bold: true };
		page.columns.forEach((column, index) => {
			column.width = index === 0 ? 42 : 40;
			column.alignment = { vertical: 'top', wrapText: index > 0 };
		});
	}
	const columns = new Map();
	page.getRow(1).eachCell((cell, number) => columns.set(cell.text.trim(), number));
	const rows = new Map();
	page.eachRow((row, number) => {
		if (number > 1 && row.getCell(1).text) rows.set(row.getCell(1).text.trim(), row);
	});
	const englishIn = (row) => row.getCell(columns.get('en')).text.trim();
	const { texts } = await pluginTexts(folder, new Map(Array.from(rows, ([key, row]) => [key, englishIn(row)])));

	const name = relative(TRACKER, file);
	let added = 0;
	let changed = 0;
	for (const [key, english] of texts) {
		const row = rows.get(key);
		if (row && englishIn(row) === english) continue;
		if (row) {
			console.warn(`${name}: to revise, the English has changed: ${key}\n    ${englishIn(row)}\n    ${english}`);
			row.getCell(columns.get('en')).value = english;
			changed++;
			continue;
		}
		const translated = sheet.get(key);
		const values = [];
		values[1] = key;
		if (translated && plain(translated.en) === english) {
			for (const [language, column] of columns) if (translated[language]) values[column] = plain(translated[language]);
		}
		values[columns.get('en')] = english;
		rows.set(key, page.addRow(values));
		added++;
	}
	let copied = 0;
	for (const [key, english] of texts) {
		for (const language of ENGLISH_ONLY.filter((locale) => columns.has(locale))) {
			const cell = rows.get(key).getCell(columns.get(language));
			if (cell.text === english) continue;
			cell.value = english;
			copied++;
		}
	}
	if (added + changed + copied > 0) await workbook.xlsx.writeFile(file);
	const unused = [...rows.keys()].filter((key) => !texts.has(key));
	if (unused.length > 0) console.warn(`${name}: no longer used: ${unused.join(', ')}`);
	const filled = [...columns.keys()].filter((language) => language !== 'key' && !NOT_FILLED.includes(language));
	const empty = [...texts.keys()].reduce((count, key) => count + filled.filter((language) => !rows.get(key).getCell(columns.get(language)).text).length, 0);
	console.log(`${name}: ${texts.size} texts, ${added} added, ${changed} changed, ${empty} translations to be written`);
	const moved = [...texts.keys()].filter((key) => sheet.has(key) && !usedByTracker.has(key));
	if (moved.length > 0) console.log(`These are in ${name} and can be deleted from the sheet of OWLCMS:\n    ${moved.join('\n    ')}`);
}

async function main() {
	const folder = join(resolve(TRACKER, process.env.OWLCMS_DIR || '../../owlcms_70'), 'shared/src/main/resources/i18n');
	const chosen = process.argv.slice(2).map((path) => resolve(path));
	const master = join(folder, 'translation4.csv');
	const waitingFile = join(TRACKER, 'src/lib/server/waiting-texts.json');
	// the author of a plugin does not need the OWLCMS repository: the languages are also those of the waiting message
	const csv = chosen.length > 0 && !existsSync(master)
		? [['key', ...Object.keys(JSON.parse(readFileSync(waitingFile, 'utf8')))]]
		: parseCsv(readFileSync(master, 'utf8'));
	const header = csv[0];
	const sheet = byKey(csv);
	const languages = header.slice(1).filter((locale) => locale && !NOT_LANGUAGES.includes(locale));

	const own = readdirSync(join(TRACKER, 'plugins')).map((name) => join(TRACKER, 'plugins', name)).filter((path) => existsSync(join(path, TRANSLATIONS_FILE)));
	const tsv = join(folder, 'tracker-home.tsv');
	const drafts = existsSync(tsv) ? byKey(readFileSync(tsv, 'utf8').trimEnd().split('\n').map((line) => line.split('\t'))) : new Map();
	const { texts, existing } = await trackerTexts(new Map([...englishOf(sheet), ...englishOf(drafts)]));

	const usedByTracker = new Set([...texts.keys(), ...existing.keys()]);
	for (const path of chosen.length > 0 ? chosen : own) await updatePluginFile(path, languages, sheet, usedByTracker);
	if (chosen.length > 0) return;

	for (const [key, english] of existing) {
		if (!sheet.has(key)) throw new Error(`${key} is not in translation4.csv`);
		if (english !== null && plain(sheet.get(key).en) !== english) console.warn(`${key} is "${plain(sheet.get(key).en)}" in OWLCMS, "${english}" in the tracker`);
	}

	const rows = rowsToTranslate(texts, sheet, drafts);
	for (const [key, row] of rows) {
		const before = drafts.get(key)?.en ?? sheet.get(key)?.en;
		if (before !== undefined && plain(before) !== row.en) console.warn(`to revise, the English has changed: ${key}\n    ${plain(before)}\n    ${row.en}`);
	}
	if (rows.size === 0) {
		rmSync(tsv, { force: true });
		console.log('All the texts are in translation4.csv.');
	} else {
		const lines = [header, ...Array.from(rows, ([key, row]) => [key, ...header.slice(1).map((locale) => (ENGLISH_ONLY.includes(locale) ? row.en : row[locale] ?? ''))])];
		writeFileSync(tsv, lines.map((line) => line.join('\t')).join('\n') + '\n');
		const filled = header.slice(1).filter((locale) => !NOT_FILLED.includes(locale));
		const empty = Array.from(rows.values()).reduce((count, row) => count + filled.filter((locale) => !row[locale]).length, 0);
		console.log(`${rows.size} texts in ${tsv}`);
		console.log(empty > 0 ? `${empty} translations are to be written by Claude; see the update-translations skill` : 'All the translations are filled in: review the file, and import it.');
	}

	const waiting = Object.fromEntries(Object.entries(sheet.get(WAITING_KEY)).filter(([locale, text]) => text && !NOT_LANGUAGES.includes(locale)).map(([locale, text]) => [locale, plain(text)]));
	const content = JSON.stringify(waiting, null, '\t') + '\n';
	if (!existsSync(waitingFile) || readFileSync(waitingFile, 'utf8') !== content) {
		writeFileSync(waitingFile, content);
		console.log('waiting-texts.json was updated: commit it.');
	}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main().catch((error) => {
		console.error(error.message);
		process.exit(1);
	});
}
