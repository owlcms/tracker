/**
 * The themes of the boards of OWLCMS, and where their style sheets are. As in OWLCMS, a theme is a folder that all the
 * scoreboards share:
 *
 *   settings/themes/<theme>/css/   the themes of the user, and the changes to those that come with the tracker
 *   owlcms-board/<theme>/          the themes that come with the tracker: nogrid, grid, public and transparent
 *   settings/<plugin>/<instance>/files/   a style sheet that is there is used by that scoreboard only, whatever its theme
 *
 * A style sheet is at /local/css/<theme>/<name>, as in OWLCMS. One that a theme of the user does not have is that of the theme
 * that it is made from. It has the address of the theme that is used: what it imports can then be a style sheet of the user.
 * As in OWLCMS, Grid is a layer over No Grid, and Transparent over Public: what the user changes in one is also in the other.
 *
 * One of the themes can be selected for all the scoreboards: see selectedTheme.
 *
 * The pictures of a theme are at /local/css/<theme>/assets/<name>: see theme-assets.js.
 *
 * See docs/plugins/scoreboard-themes.md.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import JSON5 from 'json5';
import { messageText } from '../message-texts.js';
import { SHEETS_VERSION } from '../owlcms-board/copied/sheetsVersion.js';
import { isOwlcmsTheme, OWLCMS_THEMES } from '../scoreboard-themes.js';
import { bundledFile } from './bundled-file.js';
import { themesFolder } from './folders.js';
import { isFileName } from './plugin-files.js';
import { filesIn } from './plugin-instances.js';
import { assetsFolder } from './theme-assets.js';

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

/** As in OWLCMS, the font named BigTitle in the style sheets. The browser ignores a font in those of a board: it is loaded by the page. */
const TITLE_FONT = 'bigtitle';

const folderOf = (theme) => join(themesFolder(), theme, 'css');
const isThemeName = (name) => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,79}$/u.test(name) && name.trim() === name;
const IMPORT = /@import\s+(?:url\()?["']([^"'?]+)/g;
const IMPORT_OF_THEME = /@import\s+"\.\.\/(\w+)\/(\w+\.css)[^"]*";/g;
const importsOf = (text) => [...text.matchAll(IMPORT)].map(([, address]) => address);

/** the folders in settings/themes */
const themeFolders = () => (existsSync(themesFolder()) ? readdirSync(themesFolder(), { withFileTypes: true }) : [])
	.filter((entry) => entry.isDirectory() && isThemeName(entry.name)).map(({ name }) => name);

/** The themes of the user, by name */
const userThemes = () => themeFolders().filter((name) => !isOwlcmsTheme(name)).sort((a, b) => a.localeCompare(b));

/** Those for the scoreboards. One that has no style sheets is only for the other plugins. */
export const customThemes = () => userThemes().filter((name) => existsSync(folderOf(name)));

/** the theme to use for the one that is asked for: its folder can have been deleted */
const usedTheme = (theme) => (isOwlcmsTheme(theme) || customThemes().includes(theme) ? theme : DEFAULT_THEME);

const selectionFile = () => join(themesFolder(), 'settings.json5');

/**
 * The theme that all the scoreboards have at their address without a theme, such as /rankings. It is '' when none is selected, or
 * when its folder was deleted: each scoreboard then has its first one there.
 */
export function selectedTheme() {
	if (!existsSync(selectionFile())) return '';
	try {
		const { theme } = JSON5.parse(readFileSync(selectionFile(), 'utf8'));
		return usedTheme(theme) === theme ? theme : '';
	} catch (error) {
		console.error(`[Themes] ${selectionFile()} cannot be read: ${error.message}`);
		return '';
	}
}

/** Select the theme for all the scoreboards, or '' for none. */
export function selectTheme(theme) {
	if (theme !== '' && usedTheme(theme) !== theme) return { success: false };
	mkdirSync(themesFolder(), { recursive: true });
	writeFileSync(selectionFile(), `// The theme for all the scoreboards, selected on the home page. Empty for none.\n${JSON.stringify({ theme }, null, 2)}\n`);
	return { success: true };
}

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
	// imported from where it is, for the addresses of its pictures
	const from = (other) => (existsSync(join(folderOf(other), name)) ? { text: `@import "../${other}/${name}";\n` } : themeContent(other, name));
	const base = baseTheme(theme);
	if (base !== theme) return from(base);
	const shipped = shippedFile(theme, name);
	if (!shipped) return MADE_FROM[theme] ? from(MADE_FROM[theme]) : null;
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
 * @returns {Record<string, string> | null} with `bigtitle` when the theme has a title font, for the page
 */
export function sheetAddresses(element, theme, instance = null) {
	const used = usedTheme(theme);
	const own = instance ? SHEETS[element].filter((name) => existsSync(join(instance.filesFolder, `${name}.css`))) : [];
	if (own.length === 0) {
		if (!existsSync(themesFolder())) return null;
		const themes = isOwlcmsTheme(used) ? [...themesOf(used, SHEETS[element].map((name) => `${name}.css`))] : [used];
		if (!themes.some((name) => existsSync(folderOf(name)))) return null;
	}
	const folders = [...themeFolders().flatMap((name) => [folderOf(name), assetsFolder(name)]), ...(own.length > 0 ? [instance.filesFolder] : [])];
	const version = `${SHEETS_VERSION}-${Math.round(Math.max(0, ...folders.flatMap(timesIn))).toString(36)}`;
	const names = [...SHEETS[element], ...(themeContent(used, `${TITLE_FONT}.css`) ? [TITLE_FONT] : [])];
	return Object.fromEntries(names.map((name) => [
		name, `${own.includes(name) ? instance.filesUrl : `/local/css/${encodeURIComponent(used)}`}/${name}.css?v=${version}`
	]));
}

const readme = (name, theme) => `# ${name}: a theme for the scoreboards

This theme is used by all the scoreboards that have "${name}" in their settings. An open page uses the changes at its next update. The
tracker never changes these files.

- css/ has the style sheets. They start the same as "${theme}".
- assets/ has the logos, the backgrounds and the videos.

## Addresses in the style sheets

They are those of OWLCMS, not the folders on the disk: the style sheets are at /local/css/${name}/, with assets/ under them.

| In a style sheet | What it is |
|---|---|
| @import "../${theme}/colors.css" | the same style sheet of another theme |
| url("assets/logoLeft.png") | a file in assets/ of this theme. Do not write ../assets/ |
| url("../../logos/name.png") | a file in local/logos of OWLCMS, which the tracker receives |

## Style sheets

- Each one starts with the import of the same style sheet of "${theme}". Keep this line first, and add what is different after it.
- A style sheet that is not here is that of "${theme}". One that has no changes can be deleted.
- The colors are variables, in colors.css. The sizes and the columns are variables at the top of the style sheets of "${theme}",
  at /local/css/${theme}/results.css and the like: read them there, and give another value here.
- For the scoreboards, put the other changes in the files with a name that ends with Customization.css: they are loaded last.
  For the attempt board, everything but the colors is in attemptboard.css.
- A style sheet can only hide, move or restyle what is on the page. It cannot add content.

## Title font

css/bigtitle.css has the font of the titles, as local/fonts/bigtitle.css in OWLCMS. Without it, they are in Arial. Name the font BigTitle:

    @font-face {
      font-family: 'BigTitle';
      font-weight: 100 900;
      src: url("assets/BigTitle.woff2") format("woff2");
    }

A font in another style sheet has no effect, because browsers ignore it there.

## Assets

Use these names, with any type (.svg, .png, .jpg, .webp, .webm, .mp4), so that the other plugins find them too: logoLeft, logoRight, logoMain,
logoCeremonies, logoFooter, background, sponsorsFooter, sponsorsFull, welcome, countdown, goodLift, noLift, newRecord, replay.
When logoLeft, logoRight or logoFooter is not here, it is header_left, header_right or footer_left of local/logos in OWLCMS.
`;

/** What is in the folder of the themes, for a user who opens it */
const FOLDER_README = `# The themes of the scoreboards

Each folder here is a theme, and is in the list of all the scoreboards, under its name. New Theme, under the Standard
Scoreboards on the home page of the tracker, makes one. To delete a theme, delete its folder.

- <name>/css/ has its style sheets.
- <name>/assets/ has its logos, backgrounds and videos.

A theme made for OWLCMS can be used: copy its folder from local/css, and name it css. For example, local/css/myTheme becomes myTheme/css here.

See https://github.com/owlcms/tracker/blob/main/docs/plugins/scoreboard-themes.md
`;

/** The folder of the themes, which is created with an explanation when there is none yet. */
export function preparedThemesFolder() {
	const file = join(themesFolder(), 'README.md');
	mkdirSync(themesFolder(), { recursive: true });
	if (!existsSync(file)) writeFileSync(file, FOLDER_README);
	return themesFolder();
}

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
	const taken = [...themeFolders(), ...OWLCMS_THEMES, 'responsive'];
	// two names that differ by the case are the same folder on Windows and macOS
	if (taken.some((other) => other.toLowerCase() === name.toLowerCase())) return { success: false, message: messageText('NameUsed', name) };
	const source = usedTheme(theme);
	const files = isOwlcmsTheme(source) ? importingSheets(source) : filesOfTheme(source);
	const folder = join(themesFolder(), name);
	const temporary = join(themesFolder(), `.${name}.tmp`);
	rmSync(temporary, { recursive: true, force: true });
	try {
		for (const part of ['css', 'assets']) mkdirSync(join(temporary, part), { recursive: true });
		for (const file of files) writeFileSync(join(temporary, file.name), file.content);
		writeFileSync(join(temporary, 'README.md'), readme(name, baseTheme(source)));
		renameSync(temporary, folder);
	} finally {
		rmSync(temporary, { recursive: true, force: true });
	}
	return { success: true, message: messageText('Created', name, folder), name };
}

/** the start of the style sheets that can have pictures */
const WHAT_GOES_HERE = {
	'colors.css': `/*
 * What is different goes here. The addresses are those of OWLCMS, not the folders on the disk:
 *   url("assets/background.png")     a file in the assets folder of this theme. Do not write ../assets/
 *   url("../../logos/name.png")      a file in local/logos of OWLCMS
 * The names of the logos, backgrounds and videos are in the README.md of this theme.
 */`,
	...Object.fromEntries(['results.css', 'resultsCustomization.css', 'resultsMultiCustomization.css', 'attemptboard.css'].map((name) => [
		name, '/* What is different goes here. A picture is url("assets/background.png"): see colors.css. */'
	]))
};

/**
 * Style sheets that import those of a theme that comes with the tracker. The ones that import others of the same theme are left out:
 * without them, theirs import the style sheets of the new theme.
 */
const importingSheets = (theme) => filesIn(dirname(bundledFile(`owlcms-board/${theme}/colors.css`)))
	.filter(({ name }) => name.endsWith('.css') && importsOf(themeContent(theme, name).text ?? '').every((address) => address.startsWith('../')))
	.map(({ name }) => ({ name: `css/${name}`, content: `@import "../${theme}/${name}";\n\n${WHAT_GOES_HERE[name] ?? '/* What is different goes here. */'}\n` }));

/** The files of a theme of the user, to give them with the settings that use it: [{ name, content }], such as css/colors.css */
export const filesOfTheme = (theme) => (userThemes().includes(theme) ? [['css', folderOf(theme)], ['assets', assetsFolder(theme)]] : [])
	.flatMap(([part, folder]) => filesIn(folder).map(({ name, content }) => ({ name: `${part}/${name}`, content })));

/** The option of a plugin that has the theme, if any: `customThemes` uses the style sheets, `themeAssets` only the assets */
export const themeOptionOf = (options) => options.find((option) => option.customThemes || option.themeAssets);

/** The options of a plugin for the home page: those that depend on the theme know the themes of the user. */
export function withCustomThemes(options) {
	const themeOption = themeOptionOf(options);
	const names = !themeOption ? [] : themeOption.customThemes ? customThemes() : userThemes();
	if (names.length === 0) return options;
	return options.map((option) => ({
		...option,
		...(option === themeOption ? { options: [...option.options, ...names] } : {}),
		...(option.visibleWhen?.theme ? { visibleWhen: { ...option.visibleWhen, theme: [...option.visibleWhen.theme, ...names] } } : {})
	}));
}
