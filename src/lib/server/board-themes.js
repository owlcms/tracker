/**
 * The themes of the boards of OWLCMS, and where their style sheets are. As in OWLCMS, a theme is a folder that all the
 * scoreboards share:
 *
 *   owlcms-board/<theme>/          the themes that come with the tracker: nogrid, grid, public and transparent
 *   settings/themes/<theme>/css/   the changes of the user to one of those
 *   settings/<plugin>/<instance>/files/   a style sheet that is there is used by that scoreboard only, whatever its theme
 *
 * As in OWLCMS, Grid is a layer over No Grid, and Transparent over Public: what the user changes in one is also in the other.
 * Their style sheets are at /local/css/<theme>/<name>, as in OWLCMS.
 *
 * A theme of the user has two versions, which share its assets:
 *
 *   settings/themes/<theme>/css-public/   for the screens of the room
 *   settings/themes/<theme>/css-video/    for the video stream: the address of the page has video=true
 *   settings/themes/<theme>/css/          what both have, such as the colors and the logos
 *
 * A style sheet that is missing in css-public is that of the theme of OWLCMS that it is made from, then that of css. For the video:
 * - when css-video is empty, or imports from css-public, it is the one of the room without its background;
 * - else the video has a design of its own, which has nothing from the room: it is that of Transparent, then that of css.
 *
 * The addresses have the same folders, /local/css/<theme>/css-public/<name>, so that an import can be ../css/colors.css. The same
 * style sheet of another theme is also found with ../public/colors.css, as in OWLCMS: see its route.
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
import { isOwlcmsTheme, isPublic, isVideo, OWLCMS_THEMES } from '../scoreboard-themes.js';
import { bundledFile } from './bundled-file.js';
import { themesFolder } from './folders.js';
import { isFileName } from './plugin-files.js';
import { filesIn } from './plugin-instances.js';
import { assetsFolder } from './theme-assets.js';

const DEFAULT_THEME = 'nogrid';

/** The folders for the style sheets of a theme of the user */
const SHARED = 'css';
const ROOM = 'css-public';
const VIDEO = 'css-video';
const SHEET_FOLDERS = [SHARED, ROOM, VIDEO];
/** the theme of OWLCMS for the video stream, and the one that a theme is made from when its style sheets do not say */
export const VIDEO_THEME = 'transparent';
const ROOM_THEME = 'public';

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

/** What the version of the room loses on video. The style sheets that are loaded last can have set the color again. */
const NO_BACKGROUND_COLOR = '\n* {\n\t--pageBackgroundColor: transparent;\n}\n';
const NO_BANDS = '\n:host {\n\tbackground: transparent;\n}\n';
const WITHOUT_BACKGROUND = {
	'colors.css': '\n* {\n\t--pageBackgroundColor: transparent;\n\t--pageBackgroundImage: none;\n\t--forcedScreenAspectRatio: initial;\n}\n',
	'results.css': NO_BANDS,
	'resultsMulti.css': NO_BANDS,
	...Object.fromEntries(['resultsCustomization.css', 'resultsMultiCustomization.css', 'resultsMedalsCustomization.css', 'startListCustomization.css']
		.map((name) => [name, NO_BACKGROUND_COLOR]))
};

const sheetFolder = (theme, folder) => join(themesFolder(), theme, folder);
/** the one of a theme of OWLCMS */
const folderOf = (theme) => sheetFolder(theme, SHARED);
const isThemeName = (name) => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,79}$/u.test(name) && name.trim() === name;
const IMPORT = /@import\s+(?:url\()?["']([^"'?]+)/g;
const IMPORT_OF_THEME = /@import\s+"\.\.\/(\w+)\/(\w+\.css)[^"]*";/g;
const importsOf = (text) => [...text.matchAll(IMPORT)].map(([, address]) => address);
/** the themes or the folders that the style sheets of a folder import from, in the order of their names: for ../public/colors.css, public */
const importedFrom = (folder) => filesIn(folder).filter(({ name }) => name.endsWith('.css'))
	.flatMap(({ content }) => importsOf(String(content))).map((address) => /^\.\.\/([^/]+)\//.exec(address)?.[1]).filter(Boolean);

/** the folders in settings/themes */
const themeFolders = () => (existsSync(themesFolder()) ? readdirSync(themesFolder(), { withFileTypes: true }) : [])
	.filter((entry) => entry.isDirectory() && isThemeName(entry.name)).map(({ name }) => name);

/** The themes of the user, by name */
const userThemes = () => themeFolders().filter((name) => !isOwlcmsTheme(name)).sort((a, b) => a.localeCompare(b));

/** Those for the scoreboards. One that has no style sheets is only for the other plugins. */
export const customThemes = () => userThemes().filter((name) => SHEET_FOLDERS.some((folder) => existsSync(sheetFolder(name, folder))));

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
 * The theme of OWLCMS that a theme is made from, in the room: itself, or for one of the user, the first that its style sheets import,
 * such as ../public/colors.css. A board has the same content and the same behavior in both.
 */
export function baseTheme(theme) {
	const used = usedTheme(theme);
	if (isOwlcmsTheme(used)) return used;
	return [ROOM, SHARED].flatMap((folder) => importedFrom(sheetFolder(used, folder))).find(isOwlcmsTheme) ?? ROOM_THEME;
}

/** The theme for a page with these options: public=true is Public, except for a theme of the user, which has its own version for the room. */
export const themeFor = (options) => (isPublic(options) && isOwlcmsTheme(usedTheme(options.theme)) ? ROOM_THEME : options.theme);

/** The theme of OWLCMS for a page with these options: on video, the boards are always those of the video stream. */
export const boardTheme = (options) => (isVideo(options) ? VIDEO_THEME : baseTheme(themeFor(options)));

/** a file of a theme that comes with the tracker, or null */
function shippedFile(theme, name) {
	try {
		return bundledFile(`owlcms-board/${theme}/${name}`);
	} catch {
		return null;
	}
}

/**
 * What is at the address /local/css/<theme>/<name>, for a theme of OWLCMS: the `file` of the user, or the `text` of the style sheet that
 * comes with the tracker, or null. In this text, the style sheets that are imported from another theme are brought in: those that
 * they import are then the ones of this theme. One that the user has is still imported, so that its pictures are found.
 * @returns {{ file?: string, text?: string } | null}
 */
export function themeContent(theme, name) {
	if (!isFileName(name) || !isOwlcmsTheme(theme)) return null;
	const own = join(folderOf(theme), name);
	if (existsSync(own)) return { file: own };
	const shipped = shippedFile(theme, name);
	if (!shipped) return MADE_FROM[theme] ? importable(MADE_FROM[theme], name) : null;
	return {
		text: readFileSync(shipped, 'utf8').replace(IMPORT_OF_THEME, (statement, other, sheet) => themeContent(other, sheet)?.text ?? statement)
	};
}

/** The text of a style sheet of a theme of OWLCMS, for another theme. One of the user is imported from where it is, for the addresses of its pictures. */
const importable = (theme, name) => (existsSync(join(folderOf(theme), name)) ? { text: `@import "../${theme}/${name}";\n` } : themeContent(theme, name));

/** whether the style sheets for the video stream are a design of their own, and not changes to those of the room */
function hasVideoDesign(theme) {
	if (!filesIn(sheetFolder(theme, VIDEO)).some(({ name }) => name.endsWith('.css'))) return false;
	// in OWLCMS, both are themes: the one for the video imports ../<theme>/colors.css
	return !importedFrom(sheetFolder(theme, VIDEO)).some((from) => [ROOM, theme].includes(from));
}

/** the address of the original, when what is in css comes after: imports must be first */
const ORIGINAL = 'original-';

/** The text of a style sheet that a version of a theme of the user does not have, or null */
function missingSheet(theme, folder, name) {
	const ofRoom = folder === VIDEO && !hasVideoDesign(theme);
	if (ofRoom && !name.startsWith(ORIGINAL)) {
		const room = existsSync(join(sheetFolder(theme, ROOM), name)) ? `@import "../${ROOM}/${name}";\n` : missingSheet(theme, ROOM, name);
		return room && `${room}${WITHOUT_BACKGROUND[name] ?? ''}`;
	}
	const original = (sheet) => importable(folder === VIDEO && !ofRoom ? VIDEO_THEME : baseTheme(theme), sheet)?.text ?? null;
	if (name.startsWith(ORIGINAL)) return original(name.slice(ORIGINAL.length));
	if (!existsSync(join(sheetFolder(theme, SHARED), name))) return original(name);
	return `${original(name) === null ? '' : `@import "${ORIGINAL}${name}";\n`}@import "../${SHARED}/${name}";\n`;
}

/**
 * The same for a theme of the user, at the address /local/css/<theme>/<folder>/<name>
 * @param {string} folder css, css-public or css-video
 */
export function customThemeContent(theme, folder, name) {
	if (!isFileName(name) || !SHEET_FOLDERS.includes(folder) || !customThemes().includes(theme)) return null;
	const own = join(sheetFolder(theme, folder), name);
	if (existsSync(own)) return { file: own };
	const text = folder === SHARED ? null : missingSheet(theme, folder, name);
	return text === null ? null : { text };
}

/**
 * Another address for a style sheet of a theme, or null. With the addresses of OWLCMS, a style sheet of a theme of the user can import
 * ../public/colors.css or ../otherTheme/colors.css, and have the picture ../../logos/name.png.
 * @param {{ theme: string, folder?: string, file: string }} address of /local/css/<theme>/<file> or /local/css/<theme>/<folder>/<file>
 * @returns {string | null} relative to it
 */
export function otherAddress({ theme, folder, file }) {
	if (!isFileName(file)) return null;
	const name = encodeURIComponent(file);
	if (folder) return !SHEET_FOLDERS.includes(folder) && usedTheme(folder) === folder ? `../../${encodeURIComponent(folder)}/${name}` : null;
	if (customThemes().includes(theme)) return `${ROOM}/${name}`;
	return theme === 'logos' ? `../../logos/${name}` : null;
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
 * @param {object} [instance] the instance of the plugin, which can have style sheets of its own in its files: they are for the room
 * @param {boolean} [video] for the video stream
 * @returns {Record<string, string> | null} with `bigtitle` when the theme has a title font, for the page
 */
export function sheetAddresses(element, theme, instance = null, video = false) {
	const selected = usedTheme(theme);
	const custom = !isOwlcmsTheme(selected);
	const used = video && !custom ? VIDEO_THEME : selected;
	const own = instance && !video ? SHEETS[element].filter((name) => existsSync(join(instance.filesFolder, `${name}.css`))) : [];
	if (own.length === 0) {
		if (!existsSync(themesFolder())) return null;
		if (!custom && ![...themesOf(used, SHEETS[element].map((name) => `${name}.css`))].some((name) => existsSync(folderOf(name)))) return null;
	}
	const folders = [...themeFolders().flatMap((name) => [...SHEET_FOLDERS.map((folder) => sheetFolder(name, folder)), assetsFolder(name)]), ...(own.length > 0 ? [instance.filesFolder] : [])];
	const changed = `${SHEETS_VERSION}-${Math.round(Math.max(0, ...folders.flatMap(timesIn))).toString(36)}`;
	const version = video ? VIDEO : ROOM;
	const content = (name) => (custom ? customThemeContent(used, version, name) : themeContent(used, name));
	const address = `/local/css/${encodeURIComponent(used)}${custom ? `/${version}` : ''}`;
	const names = [...SHEETS[element], ...(content(`${TITLE_FONT}.css`) ? [TITLE_FONT] : [])];
	return Object.fromEntries(names.map((name) => [
		name, `${own.includes(name) ? instance.filesUrl : address}/${name}.css?v=${changed}`
	]));
}

const readme = (name, theme) => `# ${name}: a theme for the scoreboards

This theme is used by all the scoreboards that have "${name}" in their settings. An open page uses the changes at its next update. The
tracker never changes these files.

- css/ has what the screens of the room and the video stream have in common, such as the colors and the logos.
- css-public/ has the style sheets for the screens of the room. They start the same as "${theme}", then import those of css/.
- css-video/ has the style sheets for the video stream. It can stay empty: see below.
- assets/ has the logos, the backgrounds and the videos.

## Video stream

It uses the same addresses, with video=true: /rankings?video=true. What is behind the scoreboard is then seen.

- The same design in the room and on video: leave css-video/ empty. The video stream has the style sheets of the room, without the background.
  To change something else, such as the colors, create css-video/colors.css:

      @import "../css-public/colors.css";

      * {
        --pageBackgroundColor: transparent;
        --pageBackgroundImage: none;
      }

- Another design on video, such as a frame: the style sheets of css-video/ import those of "transparent" and of css/, and have nothing from
  css-public/. One that is not there is that of "transparent", then that of css/.

      @import "../transparent/results.css";
      @import "../css/results.css";

## Addresses in the style sheets

The names are the same as in OWLCMS. The pictures are found as if assets/ were next to the style sheets.

| In a style sheet | What it is |
|---|---|
| @import "../${theme}/colors.css" | the same style sheet of another theme |
| @import "../css/colors.css" | the same style sheet, in css/ of this theme |
| url("assets/logoLeft.png") | a file in assets/ of this theme |
| url("../../logos/name.png") | a file in local/logos of OWLCMS, which the tracker receives |

## Style sheets

- What is different goes in css/. A change that is only for the screens of the room, such as the background picture, goes in css-public/.
- Those of css/ do not import another theme: the video stream would also have its background.
- Those of css-public/ start with imports. Keep these lines first, and add what is different after them.
- A style sheet that is not in css-public/ is that of "${theme}", then that of css/. One that has no changes can be deleted, but keep colors.css.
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

- <name>/css/ has what the screens of the room and the video stream have in common.
- <name>/css-public/ has the style sheets for the screens of the room.
- <name>/css-video/ has those for the video stream. Without them, it has those of the room, without the background.
- <name>/assets/ has its logos, backgrounds and videos.

A theme made for OWLCMS can be used: copy its folder from local/css, and name it css-public. For example, local/css/myTheme becomes
myTheme/css-public here. If it has another folder for the video, such as local/css/myThemeTV, that one becomes myTheme/css-video.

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
 * Make a theme of the user. From one that comes with the tracker, the style sheets of the room only import those of that theme, so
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
		for (const part of [...SHEET_FOLDERS, 'assets']) mkdirSync(join(temporary, part), { recursive: true });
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
 * What is different goes here, for the screens of the room and for the video stream. What is only for the room, such as the background
 * picture, goes in css-public.
 *   url("assets/logoLeft.png")       a file in the assets folder of this theme
 *   url("../../logos/name.png")      a file in local/logos of OWLCMS
 * The names of the logos, backgrounds and videos are in the README.md of this theme.
 */`,
	...Object.fromEntries(['results.css', 'resultsCustomization.css', 'resultsMultiCustomization.css', 'attemptboard.css'].map((name) => [
		name, '/* What is different goes here. A picture is url("assets/logoLeft.png"): see colors.css. */'
	]))
};

/**
 * The style sheets of a new theme: for the room, they import those of a theme that comes with the tracker, then the shared ones. The ones
 * that import others of the same theme are left out: without them, theirs import the style sheets of the new theme.
 */
const importingSheets = (theme) => filesIn(dirname(bundledFile(`owlcms-board/${theme}/colors.css`)))
	.filter(({ name }) => name.endsWith('.css') && importsOf(themeContent(theme, name).text ?? '').every((address) => address.startsWith('../')))
	.flatMap(({ name }) => [
		{ name: `${SHARED}/${name}`, content: `${WHAT_GOES_HERE[name] ?? '/* What is different goes here. */'}\n` },
		{ name: `${ROOM}/${name}`, content: `@import "../${theme}/${name}";\n@import "../${SHARED}/${name}";\n\n/* What is only for the screens of the room goes here. */\n` }
	]);

/** The files of a theme of the user, to give them with the settings that use it: [{ name, content }], such as css/colors.css */
export const filesOfTheme = (theme) => (userThemes().includes(theme) ? [...SHEET_FOLDERS.map((folder) => [folder, sheetFolder(theme, folder)]), ['assets', assetsFolder(theme)]] : [])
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
