/**
 * The texts that come with a theme of the user: README.md for people, and AGENTS.md for the AI agents, which read it by themselves when
 * they work in the folder. Claude reads CLAUDE.md, which imports it.
 */

/** the folders of the styles and the others, in both */
const FOLDERS = `| Folder | Style | In the address | It started from, in OWLCMS |
|---|---|---|---|
| css/ | No Grid | /rankings | css/nogrid |
| css-grid/ | Grid: the same as No Grid, with other colors and with lines | /rankings?grid=true | css/grid |
| css-public/ | Public, for the room | /rankings?public=true | css/public |
| css-video/ | Transparent, for the video stream: what is behind the scoreboard is seen | /rankings?video=true | css/transparent |
| assets/ | the logos, backgrounds, videos and fonts, for all the styles | | |
| original/ | the style sheets that this theme started from. Do not change them: no page uses them. | | |`;

const readme = (name) => `# ${name}: a theme for the scoreboards

This theme is used by all the scoreboards that have "${name}" in their settings. An open page uses the changes at its next update. An update of
the tracker never changes these files.

${FOLDERS}

## Change it

Ask an AI agent such as Claude, started in this folder or in that of the tracker. For example:

> In the theme ${name}, make the header of the room dark green, and use assets/background.png behind the scoreboards.

Then look at the page, and ask for one change at a time. A screenshot helps. AGENTS.md has the rules for the agent: they are also useful to
change the style sheets yourself.

To change a logo, replace the file in assets/. It can have another type, such as logoLeft.svg instead of logoLeft.png.

## Update it

The home page of the tracker says when the scoreboards have changed since this theme was made. The theme still works. To update it, start the
agent while the tracker is running, and ask:

> Update the theme ${name} for the new version of the tracker.

Then look at the scoreboards in the styles that you use.
`;

const agents = (name) => `# Instructions for the theme ${name}

These are the style sheets of the scoreboards of the OWLCMS tracker, for the theme ${name}. The decision lights have a style sheet of their own, which is
not in the themes.

${FOLDERS}

## Rules

- Work only in this folder. Do not change original/, except at the end of an update.
- A theme is complete. What a style sheet imports, and its pictures, are always in this folder: "../css-public/colors.css", "./results.css" or
  "../assets/logoLeft". Nothing is added to what the files say.
- The colors of the competition are usually only in css-public/ and css-video/. Put them in css/ or css-grid/ if these styles must have them.
- Each style sheet of css-grid/ imports the one of css/. Only its colors.css has more: the colors and the lines of the grid.
- Keep the imports first in a file.
- A grid for the room: copy the style sheets of css-grid/ over those of css-public/, and change the colors there. Keep the other files of css-public/.
  The video stream then has the grid too, because css-video/ imports css-public/. Ask whether that is wanted. If not, first make css-video/ independent, as below.
- The same design in the room and on video: a new theme starts like this. Each style sheet of css-video/ imports the one of css-public/, and has what is different after it.
  The background color is already transparent there. If css-public/results.css or attemptboard.css has a background picture, remove it in the same file of css-video/:

      @import "../css-public/results.css";

      .wrapper {
        background-image: none;
      }

- Another design on video: the style sheets of css-video/ import nothing from css-public/. Replace each of these imports by the text of original/css-public/, and copy
  resultsDecisionSection.css there, then make the changes.
- A style sheet can only hide, move or restyle what is on the page. It cannot add content.
- Put what you add at the end of the file, after a comment that says that everything above is the original. The next update is then easier.
- At the end, say which files were changed, and which pages to look at: the address of a scoreboard, with grid=true, public=true or video=true.

## Where things are

- The colors are variables, in colors.css. The sizes and the columns are variables at the top of results.css, and of resultsMultiCustomization.css for
  the multiple age groups.
- For the scoreboards, put the other changes in the files with a name that ends with Customization.css: they are loaded last.
  For the attempt board, everything but the colors is in attemptboard.css.
- A rule for some of the scoreboards uses the class of the wrapper: Results is the standard scoreboard, and also the medals. The others are ResultsLiftingOrder,
  ResultsRankingOrder, ResultsMultiRanks and ResultsStartList. The rules for the medals only are in resultsMedalsCustomization.css.
  Check a change on each scoreboard that it is for.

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
style sheets of the tracker are no longer those of original/. The update is a merge.

There are three versions of each style sheet:
1. original/<folder>/<file>: what the theme started from.
2. <folder>/<file>: the theme. Its differences from 1 were made on purpose.
3. The new one: /owlcms-board/owlcms/<folder>/<file> in the running tracker.
   Leave out its first line, and the ?v=... of its imports. In its logos, url('../assets/logoLeft') and url('../assets/logoRight') replace var(--board-logo-left, ...) and
   var(--board-logo-right, ...).

For each style sheet:
- 1 and 3 are the same: change nothing.
- 1 and 2 are the same: take 3.
- All are different: keep the look of 2, and add what the boards now need, such as the rules of a new column, in the colors of this theme.
- 2 is another design, with little left of 1: change only what the boards now require, and say what was changed.

A style sheet of 2 that only imports another one of this theme gets the changes of that one. Then replace the files of original/ with those of 3, and
say what to look at on the screens, in each style.
`;

/** The texts of a theme with this name: [{ name, content }] */
export const themeTexts = (name) => [
	{ name: 'README.md', content: readme(name) },
	{ name: 'AGENTS.md', content: agents(name) },
	{ name: 'CLAUDE.md', content: '@AGENTS.md\n' }
];
