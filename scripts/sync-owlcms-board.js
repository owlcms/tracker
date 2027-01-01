#!/usr/bin/env node

/**
 * Copies the boards of OWLCMS (results, multiple age groups, start list, medals, attempt board): their web components, and the
 * style sheets of the styles that the standard scoreboards offer. The boards are then the same as in OWLCMS. Run it when they change in OWLCMS:
 *
 *   npm run owlcms-board                    uses the OWLCMS repository in ../../owlcms_70
 *   OWLCMS_DIR=<folder> npm run owlcms-board
 *
 * The copies must not be edited: the changes are made in OWLCMS. Only the addresses of the files are changed here, and the
 * traces, which are for debugging. Each style is complete: what its style sheets import from another style is brought in.
 */

import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TRACKER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OWLCMS = resolve(process.env.OWLCMS_DIR || join(TRACKER, '../../owlcms_70'));

const BOARDS = ['Results.js', 'ResultsMulti.js', 'ResultsStartList.js', 'ResultsMedals.js', 'AttemptBoard.js'];
const COMPONENTS = [...BOARDS, 'renderResultsAthleteRow.js', 'TimerElement.js', 'DecisionElement.js', 'Ticker.js'];
const STYLES = ['nogrid', 'grid', 'public', 'transparent'];
// the ones that the boards use, and the ones that these import
const SHEETS = ['colors.css', 'results.css', 'resultsCustomization.css', 'resultsMulti.css', 'resultsMultiCustomization.css', 'startListCustomization.css', 'resultsMedalsCustomization.css', 'attemptboard.css'];
// those of transparent are made from those of public
const MORE_SHEETS = { public: ['public/resultsDecisionSection.css'], transparent: ['public/resultsDecisionSection.css'] };
// the same for all the styles
const SHARED_SHEETS = ['decision-lights.css', 'plates.css'];
const LOGOS = ['left.png', 'right.png', 'owlcms-logo.svg'];

const NOTICE = 'Copied from OWLCMS by scripts/sync-owlcms-board.js: do not edit';
// static/local would not be served: /local is for the files received from OWLCMS
const ADDRESS = '/owlcms-board';

const componentsFolder = join(TRACKER, 'src/lib/owlcms-board/copied');
const staticFolder = join(TRACKER, 'static/owlcms-board');
const resources = join(OWLCMS, 'shared/src/main/resources');

/** the text of a file, with that of the style sheets of the other styles that it imports */
const rulesOf = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
	.replace(/@import\s+"(\.\.\/\w+\/\w+\.css)";/g, (_, other) => rulesOf(join(dirname(file), other)).trimEnd());

/** the text of a file, with replacements that must all be found */
function changed(file, replacements = []) {
	let text = rulesOf(file);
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
for (const style of STYLES) {
	for (const source of [...SHEETS.map((sheet) => `${style}/${sheet}`), ...(MORE_SHEETS[style] || [])]) {
		const sheet = basename(source);
		const replacements = sheet === 'results.css' ? [logo('left'), logo('right')] : [];
		sheets.set(`${style}/${sheet}`, changed(join(resources, 'css', source), replacements));
	}
}
for (const sheet of SHARED_SHEETS) sheets.set(`css/${sheet}`, changed(join(resources, 'css', sheet)));

// so that the browsers do not use an older copy of a style sheet, nor of one that it imports
const hash = createHash('sha256');
for (const text of sheets.values()) hash.update(text);
const version = hash.digest('hex').slice(0, 12);
for (const [name, text] of sheets) {
	const style = dirname(name);
	const withVersions = text.replace(/(@import\s+(?:url\()?["'])([^"']+\.css)(?=["'])/g, (_, before, imported) => {
		if (!sheets.has(join(style, imported).replaceAll('\\', '/'))) throw new Error(`${name} imports ${imported}, which is not copied`);
		return `${before}${imported}?v=${version}`;
	});
	write(join(staticFolder, name), `/* ${NOTICE} */\n${withVersions}`);
}
write(join(componentsFolder, 'sheetsVersion.js'), `// ${NOTICE}\nexport const SHEETS_VERSION = '${version}';\n`);
mkdirSync(join(staticFolder, 'logos'), { recursive: true });
for (const name of LOGOS) copyFileSync(join(resources, 'logos', name), join(staticFolder, 'logos', name));
