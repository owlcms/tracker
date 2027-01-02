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

A theme is a folder that all the scoreboards share, as in OWLCMS. Yours are in `settings/themes/`, with these folders in each:

| Folder | What it has |
|---|---|
| `settings/themes/<name>/css/` | the style sheets for what the screens of the room and the video stream have in common, such as the colors and the logos |
| `settings/themes/<name>/css-public/` | the style sheets for the screens of the room |
| `settings/themes/<name>/css-video/` | the style sheets for the [video stream](#video-stream). It can be empty. |
| `settings/themes/<name>/assets/` | the logos, the backgrounds and the videos, for both |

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

What you change in `css` is for the room and for the video stream. For example, in `css/colors.css`:

```css
* {
    --videoHeaderBackgroundColor: #0b1f3a;
}
```

What is only for the room, such as the background picture, goes in `css-public`. Its style sheets start with the import of the same one of the theme that you started from, then
of the one in `css`. Keep these lines first, and add what is different after them. For example, in `css-public/colors.css`:

```css
@import "../public/colors.css";
@import "../css/colors.css";

* {
    --pageBackgroundImage: url('assets/background.png');
}
```

- A style sheet that is not in `css-public` is that of the theme that you started from, then that of `css`. So you can delete those that you do not change, except `css-public/colors.css`, which
  says what the theme starts from.
- The style sheets of `css` do not import another theme: the video stream would also have its background.

To delete a theme, delete its folder. It is then no longer in the lists. The settings that you saved for it stay, and are shown in **No Grid** until you delete them.

### Video stream

Add `video=true` to the address of a page for the video stream, as in OWLCMS: `/rankings?video=true`. What is behind the scoreboard is then seen in OBS, and the header with the logos
is above the athletes. The settings are the same as in the room. This works for the scoreboards, the medals, the attempt board and **Scoreboard with Start List and Medals**.

- **The same design as in the room.** Leave `css-video` empty: the video stream has the style sheets of the room, without the background.
  To change something else, add only the style sheet that is different. It imports the one of the room. For example, `css-video/colors.css`:

  ```css
  @import "../css-public/colors.css";

  * {
      --pageBackgroundColor: transparent;
      --pageBackgroundImage: none;
      --forcedScreenAspectRatio: initial;
      --blockBackgroundColor: rgb(0 0 0 / 0.6);
  }
  ```

- **Another design**, such as a frame around the picture, when the room has a full screen background. The style sheets of `css-video` do not import those of `css-public`. They start from **Transparent**,
  and have nothing from the room. For example, `css-video/results.css`:

  ```css
  @import "../transparent/results.css";
  @import "../css/results.css";
  ```

  A style sheet that is not in `css-video` is then that of **Transparent**, then that of `css`.

With a theme that comes with Tracker, `video=true` is **Transparent**.

`public=true` is for the screens of the room, also as in OWLCMS. It is **Public** with a theme that comes with Tracker, or with Mobile-Responsive. A theme of your own has its version for the
room with or without it. If an address has both, `video=true` is used.

### Logos, backgrounds and videos

Put them in the `assets` folder of the theme. In a style sheet, the address is `assets/` and the name:

```css
* {
    --pageBackgroundImage: url('assets/background.png');
}
```

In a style sheet, you can use these addresses:

| In a style sheet | What it is |
|---|---|
| `@import "../public/colors.css"` | the same style sheet of another theme |
| `@import "../css/colors.css"` | the same style sheet, in the `css` folder of this theme. `css-public` is the same. |
| `url('assets/logoLeft.png')` | a file in the `assets` folder of this theme |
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

Copy its folder from `local/css/` of OWLCMS, and name it `css-public`. For example, `local/css/myTheme/` becomes `settings/themes/myTheme/css-public/`. If you have another folder for the
video, such as `local/css/myThemeTV/`, name it `css-video`, in the same theme. It is not needed when it only removes the background. The addresses are the same as in OWLCMS:
`../public/results.css` is the one of the Public theme, and `../../logos/name.png` is a logo, which Tracker gets from OWLCMS. Other pictures, such as
`../../img/background.png`, are not sent to Tracker: copy them in the `assets` folder of the theme, and change their address to `assets/background.png`. If a theme imports another
one of yours, copy both.

### Change one of the themes that come with Tracker

Put the style sheet in a folder with the name of the theme, always in `css`: `settings/themes/nogrid/css/`, or the same for `grid`, `public` and `transparent`. For example, `settings/themes/nogrid/css/results.css` is
used by all the scoreboards in No Grid, instead of the one that comes with Tracker. Your themes that start from No Grid also get it.

As in OWLCMS, Grid is a layer over No Grid, and Transparent is a layer over Public. What you change in `settings/themes/nogrid/css/` is also in Grid, and what you change in
`settings/themes/public/css/` is also in Transparent. The Attempt Board of Public and Transparent is that of No Grid, with other colors.

To start from the original, import it with its full address:

```css
@import "/owlcms-board/nogrid/results.css";
```

### Change a single scoreboard

A style sheet that is in the `files` folder of a scoreboard is used by that scoreboard only, whatever its theme, and not for the video stream: for example `settings/rankings/main-hall/files/colors.css`.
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
