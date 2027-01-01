/**
 * The style sheets of an instance of a scoreboard. Copy As New gives the copy of a scoreboard with a style of OWLCMS style sheets
 * of its own, in its files: they can be changed without changing anything else, by the user or by an AI agent.
 *
 *   results.css            used by the instance
 *   original-results.css   the same as it was in OWLCMS when the copy was made, to know what was changed
 *   style-sheets.json      the style that they are for
 *   README.md              what to do with them
 *
 * See docs/plugins/scoreboard-styles.md.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isOwlcmsStyle } from '../scoreboard-styles.js';
import { bundledFile } from './bundled-file.js';

const LIST_FILE = 'style-sheets.json';
const ORIGINAL = 'original-';

/** What each board of OWLCMS loads, as in its render(); these import others */
const SHEETS = {
	'results-template': ['colors', 'results', 'resultsCustomization'],
	'resultsfull-template': ['colors', 'resultsMulti', 'resultsMultiCustomization'],
	'startlist-template': ['colors', 'results', 'startListCustomization'],
	'resultsmedals-template': ['colors', 'results', 'resultsMedalsCustomization'],
	'attempt-board-template': ['colors', 'attemptboard']
};

const IMPORT = /(@import\s+(?:url\()?["'])(?:\.\/)?([^"'?]+\.css)(?:\?v=\w+)?(?=["'])/g;

/** a style sheet of OWLCMS, without the version that the browsers need in the addresses */
const officialSheet = (style, name) => readFileSync(bundledFile(`owlcms-board/${style}/${name}`), 'utf8')
	.replace(/^\/\* Copied from OWLCMS .*\*\/\n/, '').replace(IMPORT, '$1$2');

/** the style sheets of a board, with those that they import: Map of name -> text */
function officialSheets(element, style) {
	const sheets = new Map();
	const add = (name) => {
		if (sheets.has(name)) return;
		const text = officialSheet(style, name);
		sheets.set(name, text);
		for (const [, , imported] of text.matchAll(IMPORT)) add(imported);
	};
	for (const name of SHEETS[element]) add(`${name}.css`);
	return sheets;
}

const readme = (style, names) => `# Style sheets of this scoreboard

These files are used only by this scoreboard. They start as a copy of the "${style}" style of OWLCMS. Change them here: the
page uses them at its next update. The tracker never changes them.

| File | What it is |
|---|---|
${names.map((name) => `| ${name} | used by the page |\n| ${ORIGINAL}${name} | the same file as it was in OWLCMS. Do not change it. |`).join('\n')}

## To change the look

${names.includes('attemptboard.css') ? `- The colors are variables, in colors.css. Everything else is in attemptboard.css, which is loaded last. The columns and the
  rows are the grid of .attemptBoard, and the sizes are relative to the height or the width of the screen (vh, vw).` : `- The colors are variables, in colors.css. The sizes and the columns are variables at the top of the other files.
- Put the other changes in the file with a name that ends with Customization.css, which is loaded last.`}
- The content of the page cannot be changed from here: a style sheet can only hide, move or restyle what is there.

## When OWLCMS has changed

A new version of the tracker can come with new style sheets. They are in the tracker, at /owlcms-board/${style}/, with the same
names. This scoreboard keeps its own, and the log of the tracker says which ones are not up to date. For each of them:

1. compare ${ORIGINAL}<name> with the new one: this is what OWLCMS changed
2. make the same changes in <name>, and keep what was changed for this scoreboard
3. replace ${ORIGINAL}<name> with the new one.

Ignore the first line of the new ones, and the ?v=... after the names of the imported files.
`;

/**
 * The files of the copy of an instance: with an OWLCMS style, it has its own style sheets. They are kept when the instance
 * that is copied already had some for the same style.
 * @param {string} element the board of OWLCMS
 * @param {{ options: object, files: Array<{ name: string, content: Buffer }> }} copied
 */
export function withStyleSheets(element, { options, files }) {
	const { style } = options;
	const list = files.find(({ name }) => name === LIST_FILE);
	if (!isOwlcmsStyle(style) || (list && parseList(list.content)?.style === style)) return files;
	const sheets = officialSheets(element, style);
	const names = [...sheets.keys()];
	const own = new Map(files.map(({ name, content }) => [name, content]));
	for (const [name, text] of sheets) {
		own.set(name, Buffer.from(text));
		own.set(ORIGINAL + name, Buffer.from(text));
	}
	own.set(LIST_FILE, Buffer.from(`${JSON.stringify({ style, sheets: names }, null, '\t')}\n`));
	own.set('README.md', Buffer.from(readme(style, names)));
	return [...own].map(([name, content]) => ({ name, content }));
}

function parseList(content) {
	try {
		return JSON.parse(String(content));
	} catch {
		return null;
	}
}

/** the instances whose style sheets were already compared with those of OWLCMS */
const compared = new Set();

/**
 * The style sheets that a board uses instead of those of OWLCMS, or null. The version changes when one of them does, so that
 * the pages that are open use it.
 * @returns {{ url: string, version: string, names: string[] } | null}
 */
export function ownStyleSheets(instance, style) {
	const listFile = instance ? join(instance.filesFolder, LIST_FILE) : '';
	if (!listFile || !existsSync(listFile)) return null;
	const list = parseList(readFileSync(listFile));
	if (list?.style !== style || !Array.isArray(list.sheets)) return null;
	const times = list.sheets.map((name) => [name, statSync(join(instance.filesFolder, name), { throwIfNoEntry: false })?.mtimeMs]).filter(([, time]) => time);
	if (times.length === 0) return null;
	if (!compared.has(instance.filesFolder)) {
		compared.add(instance.filesFolder);
		const changed = changedInOwlcms(instance, list);
		if (changed.length > 0) console.warn(`[Styles] ${instance.address}: OWLCMS has changed ${changed.join(', ')} since this scoreboard was copied. See README.md in ${instance.filesFolder}`);
	}
	return { url: instance.filesUrl, version: Math.max(...times.map(([, time]) => Math.round(time))).toString(36), names: times.map(([name]) => name) };
}

/** the style sheets that are no longer those that an instance was made from */
export function changedInOwlcms(instance, { style, sheets }) {
	return sheets.filter((name) => {
		const original = join(instance.filesFolder, ORIGINAL + name);
		try {
			return existsSync(original) && readFileSync(original, 'utf8') !== officialSheet(style, name);
		} catch {
			// it is no longer part of the style
			return true;
		}
	});
}
