#!/usr/bin/env node

/**
 * Copies the boards of OWLCMS (results, multiple age groups, start list, medals, attempt board): their web components, and the
 * style sheets of the standard scoreboards. The boards are then the same as in OWLCMS. Run it when they change in OWLCMS:
 *
 *   npm run owlcms-board                    uses the OWLCMS repository in ../../owlcms_70
 *   OWLCMS_DIR=<folder> npm run owlcms-board
 *
 * The copies must not be edited: the changes are made in OWLCMS. Only the addresses of the files are changed here, and the
 * traces, which are for debugging.
 *
 * They are a theme, which has a folder for each style of OWLCMS. Its style sheets only import those of the same theme:
 *   css/         css/nogrid in OWLCMS
 *   css-grid/    css/grid
 *   css-public/  css/public, for the room
 *   css-video/   css/transparent, for the video stream
 */

import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TRACKER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OWLCMS = resolve(process.env.OWLCMS_DIR || join(TRACKER, '../../owlcms_70'));

const BOARDS = ['Results.js', 'ResultsMulti.js', 'ResultsStartList.js', 'ResultsMedals.js', 'AttemptBoard.js'];
const COMPONENTS = [...BOARDS, 'renderResultsAthleteRow.js', 'TimerElement.js', 'DecisionElement.js', 'Ticker.js'];
// the name of the theme, in src/lib/scoreboard-themes.js
const THEME = 'owlcms';
// where each folder comes from
const PLACES = { css: 'nogrid', 'css-grid': 'grid', 'css-public': 'public', 'css-video': 'transparent' };
// the ones that the boards use, and the ones that these import
const SHEETS = ['colors.css', 'results.css', 'resultsCustomization.css', 'resultsMulti.css', 'resultsMultiCustomization.css', 'startListCustomization.css', 'resultsMedalsCustomization.css', 'attemptboard.css'];
const MORE_SHEETS = { 'css-public': ['resultsDecisionSection.css'] };
// the same for all the themes
const SHARED_SHEETS = ['decision-lights.css', 'plates.css'];
const LOGOS = ['left.png', 'right.png', 'owlcms-logo.svg'];

const NOTICE = 'Copied from OWLCMS by scripts/sync-owlcms-board.js: do not edit';
// static/local would not be served: /local is for the files received from OWLCMS
const ADDRESS = '/owlcms-board';

const componentsFolder = join(TRACKER, 'src/lib/owlcms-board/copied');
const staticFolder = join(TRACKER, 'static/owlcms-board');
const resources = join(OWLCMS, 'shared/src/main/resources');

/** the text of a file, with replacements that must all be found */
function changed(file, replacements = []) {
	let text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
	for (const [from, to] of replacements) {
		if (!text.includes(from)) throw new Error(`${file} has changed: ${from} was not found`);
		text = text.replaceAll(from, to);
	}
	return text;
}

function write(file, text) {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, text);
	console.log(file.slice(TRACKER.length + 1));
}

const COMPONENT_CHANGES = {
	...Object.fromEntries(BOARDS.map((name) => [name, [['src="local/logos/', `src="${ADDRESS}/logos/`], ['"./stylesheetHref.js"', '"../stylesheetHref.js"']]])),
	// always silent: the sound is not loaded
	'DecisionElement.js': [[' src="local/sounds/down.mp3"', ''], ['"./stylesheetHref.js"', '"../stylesheetHref.js"'], ['console.warn(', 'console.debug(']],
	'TimerElement.js': [['console.warn(', 'console.debug(']],
	'Ticker.js': [['console.log(', 'console.debug(']]
};

// the logos of the competition when they were received from OWLCMS, and those that OWLCMS comes with if not
const logo = (side) => [`url('../../logos/${side}.png')`, `var(--board-logo-${side}, url('${ADDRESS}/logos/${side}.png'))`];

rmSync(componentsFolder, { recursive: true, force: true });
rmSync(staticFolder, { recursive: true, force: true });
for (const name of COMPONENTS) {
	const source = join(OWLCMS, 'owlcms/src/main/frontend/components', name);
	write(join(componentsFolder, name), `// ${NOTICE}\n${changed(source, COMPONENT_CHANGES[name])}`);
}
const sheets = new Map();
const sheetOf = (folder, sheet, replacements) => changed(join(resources, 'css', folder, sheet), replacements)
	.replace(/(@import\s+(?:url\()?["'])\.\.\/(\w+)\//g, (_, before, from) => {
		const [place] = Object.entries(PLACES).find(([, name]) => name === from) || [];
		if (!place) throw new Error(`${folder}/${sheet} imports from ${from}, which is not in a theme`);
		return `${before}../${place}/`;
	});
for (const [place, folder] of Object.entries(PLACES)) {
	for (const sheet of [...SHEETS, ...(MORE_SHEETS[place] || [])]) {
		// the two others import them, with their logos
		const withLogos = sheet === 'results.css' && ['css', 'css-public'].includes(place);
		sheets.set(`${THEME}/${place}/${sheet}`, sheetOf(folder, sheet, withLogos ? [logo('left'), logo('right')] : []));
	}
}
for (const sheet of SHARED_SHEETS) sheets.set(`css/${sheet}`, changed(join(resources, 'css', sheet)));

// so that the browsers do not use an older copy of a style sheet, nor of one that it imports
const hash = createHash('sha256');
for (const text of sheets.values()) hash.update(text);
const version = hash.digest('hex').slice(0, 12);
for (const [name, text] of sheets) {
	const theme = dirname(name);
	const withVersions = text.replace(/(@import\s+(?:url\()?["'])([^"']+\.css)(?=["'])/g, (_, before, imported) => {
		if (!sheets.has(join(theme, imported).replaceAll('\\', '/'))) throw new Error(`${name} imports ${imported}, which is not copied`);
		return `${before}${imported}?v=${version}`;
	});
	write(join(staticFolder, name), `/* ${NOTICE} */\n${withVersions}`);
}
write(join(componentsFolder, 'sheetsVersion.js'), `// ${NOTICE}\nexport const SHEETS_VERSION = '${version}';\n`);
mkdirSync(join(staticFolder, 'logos'), { recursive: true });
for (const name of LOGOS) copyFileSync(join(resources, 'logos', name), join(staticFolder, 'logos', name));
