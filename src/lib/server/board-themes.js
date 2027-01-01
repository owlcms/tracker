/**
 * The themes of the boards of OWLCMS, and where their style sheets are. As in OWLCMS, a theme is a folder that all the
 * scoreboards share:
 *
 *   settings/css/<theme>/          the themes of the user, and the changes to those that come with the tracker
 *   owlcms-board/<theme>/          the themes that come with the tracker: nogrid, grid, public and transparent
 *   settings/<plugin>/<instance>/files/   a style sheet that is there is used by that scoreboard only, whatever its theme
 *
 * A style sheet is at /local/css/<theme>/<name>, as in OWLCMS. One that a theme of the user does not have is that of the theme
 * that it is made from. It has the address of the theme that is used: what it imports can then be a style sheet of the user.
 * As in OWLCMS, Grid is a layer over No Grid, and Transparent over Public: what the user changes in one is also in the other.
 *
 * See docs/plugins/scoreboard-themes.md.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { messageText } from '../message-texts.js';
import { SHEETS_VERSION } from '../owlcms-board/copied/sheetsVersion.js';
import { isOwlcmsTheme, OWLCMS_THEMES } from '../scoreboard-themes.js';
import { bundledFile } from './bundled-file.js';
import { settingsFolder } from './folders.js';
import { isFileName } from './plugin-files.js';
import { filesIn } from './plugin-instances.js';

const DEFAULT_THEME = 'nogrid';

/** As in OWLCMS, these import the style sheets of another one, and add what is different */
const MADE_FROM = { grid: 'nogrid', transparent: 'public' };

/** What each board of OWLCMS loads, as in its render(); these import others */
const SHEETS = {
	'results-template': ['colors', 'results', 'resultsCustomization'],
	'resultsfull-template': ['colors', 'resultsMulti', 'resultsMultiCustomization'],
	'startlist-template': ['colors', 'results', 'startListCustomization'],
	'resultsmedals-template': ['colors', 'results', 'resultsMedalsCustomization'],
	'attempt-board-template': ['colors', 'attemptboard']
};

const themesFolder = () => join(settingsFolder(), 'css');
const folderOf = (theme) => join(themesFolder(), theme);
const isThemeName = (name) => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,79}$/u.test(name) && name.trim() === name;
const IMPORT = /@import\s+(?:url\()?["']([^"'?]+)/g;
const IMPORT_OF_THEME = /@import\s+"\.\.\/(\w+)\/(\w+\.css)[^"]*";/g;
const importsOf = (text) => [...text.matchAll(IMPORT)].map(([, address]) => address);

/** The themes of the user, by name: their folders in settings/css */
export function customThemes() {
	if (!existsSync(themesFolder())) return [];
	return readdirSync(themesFolder(), { withFileTypes: true }).filter((entry) => entry.isDirectory() && isThemeName(entry.name) && !isOwlcmsTheme(entry.name))
		.map(({ name }) => name).sort((a, b) => a.localeCompare(b));
}

/** the theme to use for the one that is asked for: its folder can have been deleted */
const usedTheme = (theme) => (isOwlcmsTheme(theme) || customThemes().includes(theme) ? theme : DEFAULT_THEME);

/**
 * The theme of OWLCMS that a theme is made from: itself, or for one of the user, the first that its style sheets import, such as
 * ../public/colors.css. A board has the same content and the same behavior in both.
 */
export function baseTheme(theme) {
	const used = usedTheme(theme);
	if (isOwlcmsTheme(used)) return used;
	for (const name of readdirSync(folderOf(used)).filter((file) => file.endsWith('.css')).sort()) {
		const base = importsOf(readFileSync(join(folderOf(used), name), 'utf8')).map((address) => /^\.\.\/([^/]+)\//.exec(address)?.[1]).find(isOwlcmsTheme);
		if (base) return base;
	}
	return DEFAULT_THEME;
}

/** a file of a theme that comes with the tracker, or null */
function shippedFile(theme, name) {
	try {
		return bundledFile(`owlcms-board/${theme}/${name}`);
	} catch {
		return null;
	}
}

/**
 * What is at the address /local/css/<theme>/<name>: the `file` of the user, or the `text` of the style sheet that comes with the
 * tracker, or null. In this text, the style sheets that are imported from another theme are brought in: those that they import
 * are then the ones of this theme. One that the user has is still imported, so that its pictures are found.
 * @returns {{ file?: string, text?: string } | null}
 */
export function themeContent(theme, name) {
	if (!isFileName(name) || usedTheme(theme) !== theme) return null;
	const own = join(folderOf(theme), name);
	if (existsSync(own)) return { file: own };
	const base = baseTheme(theme);
	if (base !== theme) return existsSync(join(folderOf(base), name)) ? { text: `@import "../${base}/${name}";\n` } : themeContent(base, name);
	const shipped = shippedFile(theme, name);
	if (!shipped) return MADE_FROM[theme] ? themeContent(MADE_FROM[theme], name) : null;
	return {
		text: readFileSync(shipped, 'utf8').replace(IMPORT_OF_THEME, (statement, other, sheet) => themeContent(other, sheet)?.text ?? statement)
	};
}

/** The themes whose style sheets a board uses when it has this one: a theme can import from another one */
function themesOf(theme, names, found = new Set()) {
	found.add(theme);
	for (const name of names) {
		const shipped = shippedFile(theme, name);
		for (const address of shipped ? importsOf(readFileSync(shipped, 'utf8')) : []) {
			const [, other = theme, sheet] = /^(?:\.\.\/([^/]+)\/|\.\/)?([^/]+)$/.exec(address) || [];
			if (sheet) themesOf(other, [sheet], found);
		}
	}
	return found;
}

const timesIn = (folder) => (existsSync(folder) ? readdirSync(folder).map((name) => statSync(join(folder, name), { throwIfNoEntry: false })?.mtimeMs || 0) : []);

/**
 * Where a board finds its style sheets, by name, or null when they are all those that come with the tracker. The addresses
 * change when a file does, so that the pages that are open use it. A theme can import from another one.
 * @param {string} element the board of OWLCMS
 * @param {string} theme
 * @param {object} [instance] the instance of the plugin, which can have style sheets of its own in its files
 * @returns {Record<string, string> | null}
 */
export function sheetAddresses(element, theme, instance = null) {
	const used = usedTheme(theme);
	const own = instance ? SHEETS[element].filter((name) => existsSync(join(instance.filesFolder, `${name}.css`))) : [];
	if (own.length === 0) {
		if (!existsSync(themesFolder())) return null;
		const themes = isOwlcmsTheme(used) ? [...themesOf(used, SHEETS[element].map((name) => `${name}.css`))] : [used];
		if (!themes.some((name) => existsSync(folderOf(name)))) return null;
	}
	const folders = [...[...customThemes(), ...OWLCMS_THEMES].map(folderOf), ...(own.length > 0 ? [instance.filesFolder] : [])];
	const version = `${SHEETS_VERSION}-${Math.round(Math.max(0, ...folders.flatMap(timesIn))).toString(36)}`;
	return Object.fromEntries(SHEETS[element].map((name) => [
		name, `${own.includes(name) ? instance.filesUrl : `/local/css/${encodeURIComponent(used)}`}/${name}.css?v=${version}`
	]));
}

const readme = (name, theme) => `# ${name}: a theme for the scoreboards

These style sheets are used by all the scoreboards that have the theme "${name}". They start the same as "${theme}". An open page uses
the changes at its next update. The tracker never changes these files.

- Each one starts with the import of the same style sheet of "${theme}". Keep this line first, and add what is different after it.
- A style sheet that is not here is that of "${theme}". One that has no changes can be deleted.
- The colors are variables, in colors.css. The sizes and the columns are variables at the top of the style sheets of "${theme}",
  at /local/css/${theme}/results.css and the like: read them there, and give another value here.
- For the scoreboards, put the other changes in the files with a name that ends with Customization.css: they are loaded last.
  For the attempt board, everything but the colors is in attemptboard.css.
- Pictures can be put here: url("background.png"). Those that OWLCMS has in local/logos are at url("../../logos/name.png").
- A style sheet can only hide, move or restyle what is on the page. It cannot add content.
`;

/**
 * Make a theme of the user. From one that comes with the tracker, it has style sheets that only import those of that theme, so
 * that it follows the next versions of the tracker; from another theme of the user, it has the same files.
 * @param {string} typed its name, as typed by the user
 * @param {string} theme the one to start from
 * @returns {{ success: boolean, message: string, name?: string }}
 */
export function createTheme(typed, theme) {
	const name = String(typed ?? '').trim();
	if (!isThemeName(name)) return { success: false, message: messageText('NameNeeded') };
	const taken = [...customThemes(), ...OWLCMS_THEMES, 'responsive'];
	// two names that differ by the case are the same folder on Windows and macOS
	if (taken.some((other) => other.toLowerCase() === name.toLowerCase())) return { success: false, message: messageText('NameUsed', name) };
	const source = usedTheme(theme);
	const files = isOwlcmsTheme(source) ? importingSheets(source) : filesIn(folderOf(source));
	const folder = folderOf(name);
	const temporary = join(themesFolder(), `.${name}.tmp`);
	rmSync(temporary, { recursive: true, force: true });
	try {
		mkdirSync(temporary, { recursive: true });
		for (const file of files) writeFileSync(join(temporary, file.name), file.content);
		writeFileSync(join(temporary, 'README.md'), readme(name, baseTheme(source)));
		renameSync(temporary, folder);
	} finally {
		rmSync(temporary, { recursive: true, force: true });
	}
	return { success: true, message: messageText('Created', name, folder), name };
}

/**
 * Style sheets that import those of a theme that comes with the tracker. The ones that import others of the same theme are left out:
 * without them, theirs import the style sheets of the new theme.
 */
const importingSheets = (theme) => filesIn(dirname(bundledFile(`owlcms-board/${theme}/colors.css`)))
	.filter(({ name }) => name.endsWith('.css') && importsOf(themeContent(theme, name).text ?? '').every((address) => address.startsWith('../')))
	.map(({ name }) => ({ name, content: `@import "../${theme}/${name}";\n\n/* What is different goes here. */\n` }));

/** The files of a theme of the user, to give them with the settings that use it: [{ name, content }] */
export const filesOfTheme = (theme) => (customThemes().includes(theme) ? filesIn(folderOf(theme)) : []);

/** The options of a plugin for the home page: those that depend on the theme know the themes of the user. */
export function withCustomThemes(options) {
	const names = customThemes();
	if (names.length === 0 || !options.some(({ customThemes: accepted }) => accepted)) return options;
	return options.map((option) => ({
		...option,
		...(option.customThemes ? { options: [...option.options, ...names] } : {}),
		...(option.visibleWhen?.theme ? { visibleWhen: { ...option.visibleWhen, theme: [...option.visibleWhen.theme, ...names] } } : {})
	}));
}
