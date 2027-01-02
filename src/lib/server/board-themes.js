/**
 * The themes of the boards of OWLCMS, and where their style sheets are. A theme is a folder that all the scoreboards share. It has the
 * style sheets for the three places where a scoreboard is, which the address of the page gives: see placeOf in scoreboard-themes.js.
 *
 *   css/          the warmup area
 *   css-public/   the room, with public=true
 *   css-video/    the video stream, with video=true
 *   assets/       its logos, backgrounds, videos and fonts: see theme-assets.js
 *
 * - The themes that come with the tracker are in owlcms-board/<theme>/: No Grid and Grid.
 * - Those of the user are in settings/themes/<theme>/, at the addresses /local/css/<theme>/. They are complete: a new one is a copy. What a
 *   style sheet imports is always in the same theme, and nothing is added to what it says.
 * - original/ has the style sheets that a theme of the user started from. They are never used by a page: whoever updates the theme
 *   for a new version of the boards, such as an LLM, finds there what was changed on purpose.
 * - settings/<plugin>/<instance>/files/ can have a style sheet for that scoreboard only, whatever its theme.
 *
 * One of the themes can be selected for all the scoreboards: see selectedTheme. See docs/plugins/scoreboard-themes.md.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import JSON5 from 'json5';
import { messageText } from '../message-texts.js';
import { SHEETS_VERSION } from '../owlcms-board/copied/sheetsVersion.js';
import { isOwlcmsTheme, OWLCMS_THEMES, PLACES } from '../scoreboard-themes.js';
import { bundledFile } from './bundled-file.js';
import { themesFolder } from './folders.js';
import { isFileName } from './plugin-files.js';
import { filesIn } from './plugin-instances.js';
import { assetsFolder } from './theme-assets.js';

const DEFAULT_THEME = 'nogrid';
/** the names of the styles of OWLCMS, which are places here, and that of the theme that adapts to the screen */
const OTHER_NAMES = ['public', 'transparent', 'responsive'];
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

/** the folders in settings/themes */
const themeFolders = () => (existsSync(themesFolder()) ? readdirSync(themesFolder(), { withFileTypes: true }) : [])
	.filter((entry) => entry.isDirectory() && isThemeName(entry.name)).map(({ name }) => name);

/** The themes of the user, by name */
const userThemes = () => themeFolders().filter((name) => !isOwlcmsTheme(name)).sort((a, b) => a.localeCompare(b));

/** Those for the scoreboards. One that has no style sheets is only for the other plugins. */
export const customThemes = () => userThemes().filter((name) => PLACES.some((place) => existsSync(folderOf(name, place))));

/** The theme to use for the one that is asked for: its folder can have been deleted */
export const usedTheme = (theme) => (isOwlcmsTheme(theme) || customThemes().includes(theme) ? theme : DEFAULT_THEME);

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
 * What is at the address /local/css/<theme>/<place>/<name>: the `file` of the theme, or `other`, the address of the style sheet of No Grid
 * when the theme does not have it, so that a screen is never blank. The home page says which ones are missing.
 * @returns {{ file: string } | { other: string } | null}
 */
export function themeContent(theme, place, name) {
	if (!isFileName(name) || !PLACES.includes(place) || !customThemes().includes(theme)) return null;
	const file = join(folderOf(theme, place), name);
	if (existsSync(file)) return { file };
	return ALL_SHEETS.includes(name) ? { other: `/owlcms-board/${DEFAULT_THEME}/${place}/${name}?v=${SHEETS_VERSION}` } : null;
}

/** What a theme of the user does not have, such as css-video/colors.css, or css-video when it has nothing there */
export const missingSheets = (theme) => PLACES.flatMap((place) => {
	const missing = ALL_SHEETS.filter((name) => !existsSync(join(folderOf(theme, place), name)));
	return missing.length === ALL_SHEETS.length ? [place] : missing.map((name) => `${place}/${name}`);
});

const timesIn = (folder) => (existsSync(folder) ? readdirSync(folder).map((name) => statSync(join(folder, name), { throwIfNoEntry: false })?.mtimeMs || 0) : []);

/**
 * Where a board finds its style sheets, by name, or null when they are all those that come with the tracker. The addresses
 * change when a file does, so that the pages that are open use it.
 * @param {string} element the board of OWLCMS
 * @param {string} theme
 * @param {string} place css, css-public or css-video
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

const readme = (name) => `# ${name}: a theme for the scoreboards

This theme is used by all the scoreboards that have "${name}" in their settings. An open page uses the changes at its next update. The
tracker never changes these files.

| Folder | For | In the address | It started from, in OWLCMS |
|---|---|---|---|
| css/ | the warmup area | /rankings | css/nogrid, or css/grid |
| css-public/ | the room | /rankings?public=true | css/public |
| css-video/ | the video stream: what is behind the scoreboard is seen | /rankings?video=true | css/transparent |
| assets/ | the logos, backgrounds, videos and fonts, for the three | | |
| original/ | the style sheets that this theme started from. Do not change them: no page uses them. | | |

## Rules

- A theme is complete. What a style sheet imports, and its pictures, are always in this folder: "../css-public/colors.css", "./results.css" or
  "../assets/logoLeft". Nothing is added to what the files say.
- The colors that are only for the competition are usually in css-public/ and css-video/. Put them in css/ too if the warmup area must have them.
- Keep the imports first in a file.
- The same design in the room and on video: a new theme starts like this. Each style sheet of css-video/ imports the one of css-public/, and has what is different after it.
  The background color is already transparent there. If css-public/results.css or attemptboard.css has a background picture, remove it in the same file of css-video/:

      @import "../css-public/results.css";

      .wrapper {
        background-image: none;
      }

- Another design on video: the style sheets of css-video/ import nothing from css-public/. Replace each of these imports by the text of original/css-public/, and copy
  resultsDecisionSection.css there, then make the changes.
- A style sheet can only hide, move or restyle what is on the page. It cannot add content.

## Where things are

- The colors are variables, in colors.css. The sizes and the columns are variables at the top of results.css, and of resultsMultiCustomization.css for
  the multiple age groups.
- For the scoreboards, put the other changes in the files with a name that ends with Customization.css: they are loaded last.
  For the attempt board, everything but the colors is in attemptboard.css.

## Title font

bigtitle.css, in css-public/ and css-video/, has the font of the titles. Without it, they are in Arial. Name the font BigTitle:

    @font-face {
      font-family: 'BigTitle';
      font-weight: 100 900;
      src: url("../assets/BigTitle.woff2") format("woff2");
    }

A font in another style sheet has no effect, because browsers ignore it there.

## Assets

Use these names, with any type (.svg, .png, .jpg, .webp, .webm, .mp4), so that the other plugins find them too: logoLeft, logoRight, logoMain,
logoCeremonies, logoFooter, background, sponsorsFooter, sponsorsFull, welcome, countdown, goodLift, noLift, newRecord, replay.
The address does not need the type: "../assets/logoLeft". When logoLeft, logoRight or logoFooter is not here, it is header_left, header_right or
footer_left of local/logos in OWLCMS.

## Update this theme for a new version of the tracker

The boards come from OWLCMS, and a new version can have a new column or a new element that this theme has no rules for. The home page says when the
style sheets of the tracker are no longer those of original/. The update is a merge, to ask of an LLM such as Claude: "Update this theme, as its README says".

There are three versions of each style sheet:
1. original/<folder>/<file>: what the theme started from.
2. <folder>/<file>: the theme. Its differences from 1 were made on purpose.
3. The new one: /owlcms-board/nogrid/<folder>/<file> in the running tracker, or /owlcms-board/grid/ if css/ started from css/grid.
   Leave out its first line, and the ?v=... of its imports. In its logos, url('../assets/logoLeft') and url('../assets/logoRight') replace var(--board-logo-left, ...) and
   var(--board-logo-right, ...).

For each style sheet:
- 1 and 3 are the same: change nothing.
- 1 and 2 are the same: take 3.
- All are different: keep the look of 2, and add what the boards now need, such as the rules of a new column, in the colors of this theme.
- 2 is another design, with little left of 1: change only what the boards now require, and say what was changed.

A style sheet of 2 that only imports another one of this theme gets the changes of that one. Then replace the files of original/ with those of 3, and
say what to look at on the screens: the warmup area, the room and the video stream.
`;

/** What is in the folder of the themes, for a user who opens it */
const FOLDER_README = `# The themes of the scoreboards

Each folder here is a theme, and is in the list of all the scoreboards, under its name. New Theme, under the Standard
Scoreboards on the home page of the tracker, makes one. To delete a theme, delete its folder. To copy it to another tracker, copy its folder.

- <name>/css/ has the style sheets for the warmup area.
- <name>/css-public/ has those for the room: the addresses with public=true.
- <name>/css-video/ has those for the video stream: the addresses with video=true.
- <name>/assets/ has its logos, backgrounds, videos and fonts.

The README.md of each theme says how to change it, and how to update it for a new version of the tracker.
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
 * Make a theme of the user, which is a copy of another one: one that comes with the tracker, or one of the user.
 * @param {string} typed its name, as typed by the user
 * @param {string} theme the one to start from
 * @returns {{ success: boolean, message: string, name?: string }}
 */
export function createTheme(typed, theme) {
	const name = String(typed ?? '').trim();
	if (!isThemeName(name)) return { success: false, message: messageText('NameNeeded') };
	const taken = [...themeFolders(), ...OWLCMS_THEMES, ...OTHER_NAMES];
	// two names that differ by the case are the same folder on Windows and macOS
	if (taken.some((other) => other.toLowerCase() === name.toLowerCase())) return { success: false, message: messageText('NameUsed', name) };
	const source = usedTheme(theme);
	const sheets = isOwlcmsTheme(source) ? standardSheets(source) : [];
	const files = isOwlcmsTheme(source) ? [...sheets, ...sheets.map((sheet) => ({ ...sheet, name: `${ORIGINAL}/${sheet.name}` }))] : filesOfTheme(source);
	const folder = join(themesFolder(), name);
	const temporary = join(themesFolder(), `.${name}.tmp`);
	rmSync(temporary, { recursive: true, force: true });
	try {
		for (const part of [...PLACES, 'assets']) mkdirSync(join(temporary, part), { recursive: true });
		for (const file of files) {
			mkdirSync(dirname(join(temporary, file.name)), { recursive: true });
			writeFileSync(join(temporary, file.name), file.content);
		}
		writeFileSync(join(temporary, 'README.md'), readme(name));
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
