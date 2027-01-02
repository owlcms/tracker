/**
 * The themes of the boards of OWLCMS, and where their style sheets are. A theme is a folder that all the scoreboards share. It has the
 * style sheets for the four styles of OWLCMS. The address of the page has the style: see placeOf in scoreboard-themes.js.
 *
 *   css/          No Grid
 *   css-grid/     Grid, with grid=true
 *   css-public/   Public, for the room, with public=true
 *   css-video/    Transparent, for the video stream, with video=true
 *   assets/       its logos, backgrounds, videos and fonts: see theme-assets.js
 *
 * - The one that comes with the tracker, which is the same as in OWLCMS, is in owlcms-board/owlcms/.
 * - Those of the user are in settings/themes/<theme>/, at the addresses /local/css/<theme>/. They are complete: a new one is a copy. What a
 *   style sheet imports is always in the same theme, and nothing is added to what it says.
 * - original/ has the style sheets that a theme of the user started from. They are never used by a page: whoever updates the theme
 *   for a new version of the boards, such as an LLM, finds there what was changed on purpose.
 * - settings/<plugin>/<instance>/files/ can have a style sheet for that scoreboard only, whatever its theme.
 *
 * One of the themes can be selected for all the scoreboards: see themeForAll. See docs/plugins/scoreboard-themes.md.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import JSON5 from 'json5';
import { messageText } from '../message-texts.js';
import { SHEETS_VERSION } from '../owlcms-board/copied/sheetsVersion.js';
import { DEFAULT_STYLE, isOwlcmsTheme, OWLCMS_THEMES, PLACES, RESPONSIVE_THEME, STYLE_NAMES } from '../scoreboard-themes.js';
import { bundledFile } from './bundled-file.js';
import { themesFolder } from './folders.js';
import { isFileName } from './plugin-files.js';
import { filesIn } from './plugin-instances.js';
import { assetsFolder } from './theme-assets.js';
import { themeTexts } from './theme-texts.js';

const [DEFAULT_THEME] = OWLCMS_THEMES;
/** the short names that an address can have for a theme: /rankings?theme=mobile */
const SHORT_NAMES = new Map([['mobile', RESPONSIVE_THEME]]);
/** the names that a theme of the user cannot have: those of the styles, which an address can also have after the plugin, and of the theme that adapts to the screen */
const RESERVED_NAMES = [...STYLE_NAMES, RESPONSIVE_THEME, ...SHORT_NAMES.keys()];
const ORIGINAL = 'original';

/** What each board of OWLCMS loads, as in its render(); these import others */
const SHEETS = {
	'results-template': ['colors', 'results', 'resultsCustomization'],
	'resultsfull-template': ['colors', 'resultsMulti', 'resultsMultiCustomization'],
	'startlist-template': ['colors', 'results', 'startListCustomization'],
	'resultsmedals-template': ['colors', 'results', 'resultsMedalsCustomization'],
	'attempt-board-template': ['colors', 'attemptboard']
};
const ALL_SHEETS = [...new Set(Object.values(SHEETS).flat())].map((name) => `${name}.css`);

/** As in OWLCMS, the font named BigTitle in the style sheets. The browser ignores a font in those of a board: it is loaded by the page. */
const TITLE_FONT = 'bigtitle';

const folderOf = (theme, place) => join(themesFolder(), theme, place);
const isThemeName = (name) => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,79}$/u.test(name) && name.trim() === name;

/** a theme folder can be a link to one that is kept elsewhere, such as with the files of a competition; a link to nothing is not one */
const isFolder = (entry) => entry.isDirectory() || (entry.isSymbolicLink() && statSync(join(themesFolder(), entry.name), { throwIfNoEntry: false })?.isDirectory());

/** the folders in settings/themes */
const themeFolders = () => (existsSync(themesFolder()) ? readdirSync(themesFolder(), { withFileTypes: true }) : [])
	.filter((entry) => isFolder(entry) && isThemeName(entry.name)).map(({ name }) => name);

/** The themes of the user, by name */
const userThemes = () => themeFolders().filter((name) => !isOwlcmsTheme(name)).sort((a, b) => a.localeCompare(b));

const hasSheets = (theme) => PLACES.some((place) => existsSync(folderOf(theme, place)));

/** Those for the scoreboards: with style sheets, or with assets only, in which case the style sheets are those of OWLCMS. */
export const customThemes = () => userThemes().filter((name) => hasSheets(name) || existsSync(assetsFolder(name)));

/** The theme to use for the one that is asked for: its folder can have been deleted */
export const usedTheme = (theme) => (isOwlcmsTheme(theme) || customThemes().includes(theme) ? theme : DEFAULT_THEME);

/**
 * The theme that an address asks for. It is typed by hand: capitals do not matter, and there is a short name for the theme that adapts to the
 * screen. A name that is not that of a theme stays as it is.
 */
export function themeNamed(asked) {
	const names = [...userThemes(), ...OWLCMS_THEMES, RESPONSIVE_THEME];
	if (!asked) return asked;
	const lower = String(asked).toLowerCase();
	return SHORT_NAMES.get(lower) ?? names.find((name) => name === asked) ?? names.find((name) => name.toLowerCase() === lower) ?? asked;
}

const selectionFile = () => join(themesFolder(), 'settings.json5');

function selection() {
	if (!existsSync(selectionFile())) return {};
	try {
		return JSON5.parse(readFileSync(selectionFile(), 'utf8')) || {};
	} catch (error) {
		console.error(`[Themes] ${selectionFile()} cannot be read: ${error.message}`);
		return {};
	}
}

const canBeSelected = (theme) => theme === RESPONSIVE_THEME || usedTheme(theme) === theme;

/** The theme of the scoreboards with this name, or '' when there is none, such as when its folder was deleted */
export function existingTheme(name) {
	const theme = themeNamed(name);
	return theme && canBeSelected(theme) ? theme : '';
}

/**
 * The theme that the user selected for all the scoreboards. It is '' until there is one, or when its folder was deleted: see themeForAll
 */
export function selectedTheme() {
	const { theme } = selection();
	return theme && canBeSelected(theme) ? theme : '';
}

/** The theme of all the scoreboards that have none in their address or in their instance: see lookOf in scoreboard-themes.js */
export const themeForAll = () => selectedTheme() || DEFAULT_THEME;

/** The style of those that have none. The theme that adapts to the screen does not use it. */
export function selectedStyle() {
	const { style } = selection();
	return STYLE_NAMES.includes(style) ? style : DEFAULT_STYLE;
}

export const lookForAll = () => ({ theme: themeForAll(), style: selectedStyle() });

/** Select the theme for all the scoreboards, and the style. Without a style, it stays as it is. */
export function selectTheme(theme, style = selection().style ?? DEFAULT_STYLE) {
	if (!canBeSelected(theme) || !STYLE_NAMES.includes(style)) return { success: false };
	mkdirSync(themesFolder(), { recursive: true });
	writeFileSync(selectionFile(), `// The theme for all the scoreboards, selected on the home page, and the style.\n${JSON.stringify({ theme, style }, null, 2)}\n`);
	return { success: true };
}

/**
 * What is at the address /local/css/<theme>/<place>/<name>: the `file` of the theme, or `other`, the address of the style sheet of OWLCMS
 * when the theme does not have it, so that a screen is never blank. The home page says which ones are missing.
 * @returns {{ file: string } | { other: string } | null}
 */
export function themeContent(theme, place, name) {
	if (!isFileName(name) || !PLACES.includes(place) || !customThemes().includes(theme)) return null;
	const file = join(folderOf(theme, place), name);
	if (existsSync(file)) return { file };
	return ALL_SHEETS.includes(name) ? { other: `/owlcms-board/${DEFAULT_THEME}/${place}/${name}?v=${SHEETS_VERSION}` } : null;
}

/**
 * What a theme of the user does not have, such as css-video/colors.css, or css-video when it has nothing there. One that has no
 * style sheets at all is not incomplete: it is for the graphics.
 */
export const missingSheets = (theme) => (hasSheets(theme) ? PLACES : []).flatMap((place) => {
	const missing = ALL_SHEETS.filter((name) => !existsSync(join(folderOf(theme, place), name)));
	return missing.length === ALL_SHEETS.length ? [place] : missing.map((name) => `${place}/${name}`);
});

const timesIn = (folder) => (existsSync(folder) ? readdirSync(folder).map((name) => statSync(join(folder, name), { throwIfNoEntry: false })?.mtimeMs || 0) : []);

/**
 * Where a board finds its style sheets, by name, or null when they are all those that come with the tracker. The addresses
 * change when a file does, so that the pages that are open use it.
 * @param {string} element the board of OWLCMS
 * @param {string} theme
 * @param {string} place one of PLACES
 * @param {object} [instance] the instance of the plugin, which can have style sheets of its own in its files: they are not for the video stream
 * @returns {Record<string, string> | null} with `bigtitle` when the theme has a title font there, for the page
 */
export function sheetAddresses(element, theme, place, instance = null) {
	const used = usedTheme(theme);
	const custom = !isOwlcmsTheme(used);
	const own = instance && place !== 'css-video' ? SHEETS[element].filter((name) => existsSync(join(instance.filesFolder, `${name}.css`))) : [];
	if (!custom && own.length === 0) return null;
	const folders = [...(custom ? [...PLACES.map((each) => folderOf(used, each)), assetsFolder(used)] : []), ...(own.length > 0 ? [instance.filesFolder] : [])];
	const version = `${SHEETS_VERSION}-${Math.round(Math.max(0, ...folders.flatMap(timesIn))).toString(36)}`;
	const address = custom ? `/local/css/${encodeURIComponent(used)}/${place}` : `/owlcms-board/${used}/${place}`;
	const names = [...SHEETS[element], ...(custom && existsSync(join(folderOf(used, place), `${TITLE_FONT}.css`)) ? [TITLE_FONT] : [])];
	return Object.fromEntries(names.map((name) => [name, `${own.includes(name) ? instance.filesUrl : address}/${name}.css?v=${version}`]));
}

/** The logos of the boards in a theme of the user: the one in its assets, or else that of OWLCMS. See theme-assets.js */
const THEME_LOGOS = [/var\(--board-logo-(left|right), url\('[^']*'\)\)/g, (_, side) => `url('../assets/${side === 'left' ? 'logoLeft' : 'logoRight'}')`];

/** The style sheets of a theme that comes with the tracker, as they are in a theme of the user: [{ name, content }], such as css/colors.css */
const standardSheets = (theme) => PLACES.flatMap((place) => filesIn(dirname(bundledFile(`owlcms-board/${theme}/${place}/colors.css`)))
	.filter(({ name }) => name.endsWith('.css'))
	.map(({ name, content }) => ({
		name: `${place}/${name}`,
		content: String(content).replace(/^\/\* Copied from OWLCMS.*\n/, '').replace(/(\.css)\?v=\w+/g, '$1').replace(...THEME_LOGOS)
	})));

/** the style sheets that a theme of the user started from */
const originalSheets = (theme) => PLACES.flatMap((place) => filesIn(join(folderOf(theme, ORIGINAL), place)).map(({ name, content }) => ({ name: `${place}/${name}`, content: String(content) })));

/** Whether a theme of the user started from style sheets that are no longer those of the tracker. One without originals does not say. */
export function isFromOlderSheets(theme) {
	const original = new Map(originalSheets(theme).map(({ name, content }) => [name, content]));
	return original.size > 0 && !OWLCMS_THEMES.some((standard) => standardSheets(standard).every(({ name, content }) => original.get(name) === content));
}

/** The files of a theme of the user, to give them with the settings that use it: [{ name, content }], such as css/colors.css */
export const filesOfTheme = (theme) => (userThemes().includes(theme) ? ['', ...PLACES, 'assets', ...PLACES.map((place) => `${ORIGINAL}/${place}`)] : [])
	.flatMap((folder) => filesIn(join(themesFolder(), theme, folder)).map(({ name, content }) => ({ name: folder ? `${folder}/${name}` : name, content })));

/** What is in the folder of the themes, for a user who opens it */
const FOLDER_README = `# The themes of the scoreboards

Each folder here is a theme, and is in the list of all the scoreboards, under its name. New Theme, under the Standard
Scoreboards on the home page of the tracker, makes one. To delete a theme, delete its folder. To copy it to another tracker, copy its folder.

- <name>/css/ has the style sheets of the style No Grid.
- <name>/css-grid/ has those of Grid: the addresses with grid=true.
- <name>/css-public/ has those of Public, for the room: the addresses with public=true.
- <name>/css-video/ has those of Transparent, for the video stream: the addresses with video=true.
- <name>/assets/ has its logos, backgrounds, videos and fonts.

The README.md of each theme says how to change it, and how to update it for a new version of the tracker, with an AI agent. The agents read its
AGENTS.md by themselves.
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
 * Make a theme of the user, which is a copy of another one: the one that comes with the tracker, or one of the user.
 * @param {string} typed its name, as typed by the user
 * @param {string} theme the one to start from
 * @returns {{ success: boolean, message: string, name?: string }}
 */
export function createTheme(typed, theme) {
	const name = String(typed ?? '').trim();
	if (!isThemeName(name)) return { success: false, message: messageText('NameNeeded') };
	const taken = [...themeFolders(), ...OWLCMS_THEMES, ...RESERVED_NAMES];
	// two names that differ by the case are the same folder on Windows and macOS
	if (taken.some((other) => other.toLowerCase() === name.toLowerCase())) return { success: false, message: messageText('NameUsed', name) };
	const source = usedTheme(theme);
	// a theme that has no style sheets uses those of OWLCMS: the copy gets them, to be changed
	const standard = isOwlcmsTheme(source) ? source : hasSheets(source) ? null : DEFAULT_THEME;
	const sheets = standard ? standardSheets(standard) : [];
	const files = [...sheets, ...sheets.map((sheet) => ({ ...sheet, name: `${ORIGINAL}/${sheet.name}` })), ...(isOwlcmsTheme(source) ? [] : filesOfTheme(source))];
	const folder = join(themesFolder(), name);
	const temporary = join(themesFolder(), `.${name}.tmp`);
	rmSync(temporary, { recursive: true, force: true });
	try {
		for (const part of [...PLACES, 'assets']) mkdirSync(join(temporary, part), { recursive: true });
		for (const file of files) {
			mkdirSync(dirname(join(temporary, file.name)), { recursive: true });
			writeFileSync(join(temporary, file.name), file.content);
		}
		for (const text of themeTexts(name)) writeFileSync(join(temporary, text.name), text.content);
		renameSync(temporary, folder);
	} finally {
		rmSync(temporary, { recursive: true, force: true });
	}
	return { success: true, message: messageText('Created', name, folder), name };
}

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
