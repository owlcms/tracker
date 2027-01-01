# Changing the Theme of a Scoreboard

You can have a scoreboard with your own colors, sizes and layout, without writing a plugin. This works for the **No Grid**, **Grid**, **Public** and **Transparent** themes of the
Standard Scoreboard, Lifting Order, Rankings, Multiple Age Groups, Start List, Medals and Attempt Board.

## Sizes and columns

The size of the text, the width of the teams and the columns do not need a copy. They are in the settings of each theme, on the home page:

- **Font Size** and **Team Column Width**: if empty, they are those of the theme. In the address of the page, they can also have the names used by OWLCMS: `?em=1.2&tw=8`.
- **Abbreviated First Name**: a name of 45 characters or more has the initials of the first names.
- The **Columns** tab shows or hides each of the optional columns. **As in the theme** leaves it to OWLCMS and to the style sheets. On a screen held upright, **Show** has no effect on
  most columns, because the theme chooses those that there is room for.

The settings also work with a theme of your own, and win over its style sheets.

## Make a theme

A theme is a folder that all the scoreboards share, as in OWLCMS. Yours are in `settings/themes/`, with two folders in each:

| Folder | What it has |
|---|---|
| `settings/themes/<name>/css/` | the style sheets |
| `settings/themes/<name>/assets/` | the logos, the backgrounds and the videos |

1. On the home page, open the **Standard Scoreboards** section. At the bottom, choose **New Theme**.
2. Type a name, such as *Blue*, and select the theme to start from, such as **Public**.

*Blue* is now in the list of each scoreboard and of the attempt board, after the themes that come with Tracker. Its addresses are `/rankings/blue`, `/medals/blue` and so on. Each
scoreboard has its own settings for it, which start as those of the theme that you started from.

The style sheets are in `settings/themes/Blue/css/`. What you change there changes all the scoreboards that have this theme. An open page uses the changes at its next update.

**Open Themes Directory**, next to **New Theme**, opens `settings/themes/`. It is only there when the browser is on the computer of Tracker. A folder that you add is a
theme as soon as the home page is opened again.

To have the same theme everywhere, select it in **Theme for all the scoreboards**, above **New Theme**:

- The addresses without a theme, such as `/rankings` and `/medals`, open this theme, with the settings that you saved for it.
- So does **Scoreboard with Start List and Medals**, unless you changed its addresses.
- The other addresses, such as `/rankings/public`, do not change. The Mobile-Responsive rankings are at `/rankings/default`.
- A page that is already open has the new theme once it is loaded again.

Give the addresses without a theme to the screens: the next competition then only needs another theme selected.

To have other settings with the same theme, such as other columns in another room, use **Copy As New** in the settings of the scoreboard. The copy has its own name and address.

Each style sheet starts with the import of the same one of the theme that you started from. Keep this line first, and add what is different after it:

```css
@import "../public/colors.css";

* {
    --pageBackgroundColor: #0b1f3a;
}
```

A style sheet that is not in the folder is that of the theme that you started from, so you can delete those that you do not change.
To delete a theme, delete its folder. It is then no longer in the lists. The settings that you saved for it stay, and are shown in **No Grid** until you delete them.

### Logos, backgrounds and videos

Put them in the `assets` folder of the theme. In a style sheet, the address is `assets/` and the name:

```css
* {
    --pageBackgroundImage: url('assets/background.png');
}
```

The addresses are those of OWLCMS, not the folders on the disk:

| In a style sheet | What it is |
|---|---|
| `@import "../public/colors.css"` | the same style sheet of another theme |
| `url('assets/logoLeft.png')` | a file in the `assets` folder of this theme. Do not write `../assets/` |
| `url('../../logos/name.png')` | a file in `local/logos` of OWLCMS, which Tracker receives |

Use these names, so that the other plugins also find them: `logoLeft`, `logoRight`, `logoMain`, `logoCeremonies`, `logoFooter`, `background`, `sponsorsFooter`, `sponsorsFull`,
`welcome`, `countdown`, `goodLift`, `noLift`, `newRecord` and `replay`. A theme can also have files with other names, for its own style sheets.

- The type is free: `.svg`, `.png`, `.jpg` or `.webp` for a picture, `.webm` or `.mp4` for a video. If you replace `logoLeft.png` with `logoLeft.svg`, the style sheet does not have to change.
- When the theme has no `logoLeft`, `logoRight` or `logoFooter`, Tracker uses `header_left`, `header_right` or `footer_left` of `local/logos` in OWLCMS. For the first two, `left` and `right` are used if there are none.
- A theme that has only assets is not in the list of the scoreboards.

### Title font

The **Public** and **Transparent** themes have the title and the waiting page in a font named `BigTitle`, as in OWLCMS, or in Arial when there is none. To choose it, put the font file in the
`assets` folder of the theme, and create `css/bigtitle.css`:

```css
@font-face {
    font-family: 'BigTitle';
    font-weight: 100 900;
    src: url('assets/BigTitle.woff2') format('woff2');
}
```

Use this file only for the fonts: browsers ignore a font that is in another style sheet of the theme. For a theme made for OWLCMS, copy the files of `local/fonts/` in `assets`,
and change their addresses in `bigtitle.css`.

### Use a theme made for OWLCMS

Copy its folder from `local/css/` of OWLCMS, and name it `css`. For example, `local/css/myTheme/` becomes `settings/themes/myTheme/css/`. The addresses are the same as in OWLCMS:
`../public/results.css` is the one of the Public theme, and `../../logos/name.png` is a logo, which Tracker gets from OWLCMS. Other pictures, such as
`../../img/background.png`, are not sent to Tracker: copy them in the `assets` folder of the theme, and change their address to `assets/background.png`. If a theme imports another
one of yours, copy both.

### Change one of the themes that come with Tracker

Put the style sheet in a folder with the name of the theme: `settings/themes/nogrid/css/`, or the same for `grid`, `public` and `transparent`. For example, `settings/themes/nogrid/css/results.css` is
used by all the scoreboards in No Grid, instead of the one that comes with Tracker. Your themes that start from No Grid also get it.

As in OWLCMS, Grid is a layer over No Grid, and Transparent is a layer over Public. What you change in `settings/themes/nogrid/css/` is also in Grid, and what you change in
`settings/themes/public/css/` is also in Transparent. The Attempt Board of Public and Transparent is that of No Grid, with other colors.

To start from the original, import it with its full address:

```css
@import "/owlcms-board/nogrid/results.css";
```

### Change a single scoreboard

A style sheet that is in the `files` folder of a scoreboard is used by that scoreboard only, whatever its theme: for example `settings/rankings/main-hall/files/colors.css`.
It can start with `@import "/local/css/Blue/colors.css";`.

## Ask Claude

Start Claude in the folder of your Tracker, or in the folder of the theme. For example:

> Read `settings/themes/Blue/README.md`. In these style sheets, change the background to dark blue (#0b1f3a), and make the names and the totals 15% larger. The columns must still fit on a 1920 x 1080 screen.

Then look at the page, and ask for one change at a time. A screenshot helps.

## Where things are

| To change | Look in |
|---|---|
| the colors: background, good and failed lifts, current and next athlete, medals | the variables of `colors.css` |
| the size of the text, the width of the columns | the variables at the top of `results.css`. Multiple Age Groups has the widths of its columns in `resultsMultiCustomization.css`. |
| the Attempt Board, except its colors | `attemptboard.css`. The columns and the rows are the grid of `.attemptBoard`, and the sizes are relative to the screen. |
| anything else | the file with a name that ends with `Customization.css`. It is loaded last, so its rules win. |

- The board is inside a shadow root: a style sheet of the page, or of the browser, has no effect on it. These files are the only way.
- A style sheet can hide, move or restyle what is on the board. It cannot add content. For this, [make a plugin](ai-agents.md#starting-from-a-standard-plugin).
- The decision lights have a style sheet of their own, which is the same for all the scoreboards.
- **Mobile-Responsive** has no such files, and a theme cannot start from it.

## Another computer

**Download**, in the settings of a scoreboard, gives a zip file with its settings and its theme. Unpack it in the `settings` folder of the other Tracker.

## When OWLCMS changes its style sheets

A new version of Tracker can come with new style sheets. Your themes import them, so they get what is new, and keep what you changed.
Look at your scoreboards after an update: a change that you made may no longer be right.
