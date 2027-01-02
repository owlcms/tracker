# Changing the Theme of a Scoreboard

You can have a scoreboard with your own colors, sizes and layout, without writing a plugin. This works for the **No Grid** and **Grid** themes of the
Standard Scoreboard, Lifting Order, Rankings, Multiple Age Groups, Start List, Medals and Attempt Board.

## The warmup area, the room and the video stream

A theme has a version for each of the three places where a scoreboard is shown. The address of the page selects it, as in OWLCMS:

| Place | Address | In OWLCMS, it is |
|---|---|---|
| the warmup area | `/rankings` | No Grid, or Grid |
| the room | `/rankings?public=true` | Public |
| the video stream | `/rankings?video=true` | Transparent: what is behind the scoreboard is seen in OBS |

- This works for the scoreboards, the medals, the start list and the attempt board. The settings are the same in the three places.
- If an address has both, `video=true` is used.
- **Scoreboard with Start List and Medals** is for the room, or for the video stream with `video=true`.
- **Mobile-Responsive** has no version for the room or for the video stream: those of No Grid are used.
- The current attempt is at the top in the warmup area only, and the decision section is for the room and the video stream, as in OWLCMS. The settings of each theme can change this.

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
| `settings/themes/<name>/css/` | the style sheets for the warmup area |
| `settings/themes/<name>/css-public/` | the style sheets for the room |
| `settings/themes/<name>/css-video/` | the style sheets for the video stream |
| `settings/themes/<name>/assets/` | the logos, the backgrounds, the videos and the fonts, for the three |
| `settings/themes/<name>/original/` | the style sheets that the theme started from, to [update it](#when-the-scoreboards-change). No page uses them. |

1. On the home page, open the **Standard Scoreboards** section. At the bottom, choose **New Theme**.
2. Type a name, such as *Blue*, and select the theme to start from, such as **No Grid**.

*Blue* is now in the list of each scoreboard and of the attempt board, after the themes that come with Tracker. Its addresses are `/rankings/blue`, `/medals/blue` and so on. Each
scoreboard has its own settings for it.

The new theme is a complete copy. What you change in `settings/themes/Blue/` changes all the scoreboards that have this theme. An open page uses the changes at its next update.

**Open Themes Directory**, next to **New Theme**, opens `settings/themes/`. It is only there when the browser is on the computer of Tracker. A folder that you add is a
theme as soon as the home page is opened again.

To have the same theme everywhere, select it in **Theme for all the scoreboards**, above **New Theme**:

- The addresses without a theme, such as `/rankings` and `/medals`, open this theme, with the settings that you saved for it.
- So does **Scoreboard with Start List and Medals**, unless you changed its addresses.
- The other addresses, such as `/rankings/grid`, do not change. The Mobile-Responsive rankings are at `/rankings/default`.
- A page that is already open has the new theme once it is loaded again.

Give the addresses without a theme to the screens: the next competition then only needs another theme selected.

To have other settings with the same theme, such as other columns in another room, use **Copy As New** in the settings of the scoreboard. The copy has its own name and address.

For example, for a dark blue background in the room, change this line at the top of `css-public/colors.css`:

```css
--pageBackgroundColor: #0b1f3a;
```

For a picture behind the scoreboards, add this at the end of `css-public/results.css`. The attempt board has its own file, `css-public/attemptboard.css`.

```css
.wrapper {
    background: url('../assets/background') center / cover no-repeat;
}
```

- **A theme works alone.** What its style sheets import, and their pictures, are always in the folder of the theme. Tracker adds nothing to what they say.
- The colors that are only for the competition are usually in `css-public` and `css-video`, so that the warmup area stays plain. If you want them there too, put them in `css`.
- If a theme lacks a style sheet, the one of No Grid is used, and the home page says which one is missing.

To delete a theme, delete its folder. It is then no longer in the lists. The settings that you saved for it stay, and are shown in **No Grid** until you delete them.

### The video stream

- **The same design as in the room.** A new theme starts like this: the style sheets of `css-video` import those of `css-public`, and only have what is different. For example, `css-video/results.css`:

  ```css
  @import "../css-public/results.css";

  .wrapper {
      background-image: none;
  }
  ```

  The background color is already transparent, in `css-video/colors.css`. Remove the picture if you added one in the room, as here, and the same in `attemptboard.css`.

- **Another design**, such as a simple header on the stream when the room has a full screen background. The style sheets of `css-video` then import nothing from `css-public`: replace each of these imports by
  the original text of the style sheet, which is in `original/css-public`, then make your changes. Claude can do it.

### Logos, backgrounds and videos

Put them in the `assets` folder of the theme. In a style sheet, the address is `../assets/` and the name, with or without the type: `url('../assets/background')`.

Use these names, so that the other plugins also find them: `logoLeft`, `logoRight`, `logoMain`, `logoCeremonies`, `logoFooter`, `background`, `sponsorsFooter`, `sponsorsFull`,
`welcome`, `countdown`, `goodLift`, `noLift`, `newRecord` and `replay`. A theme can also have files with other names, for its own style sheets.

- The type is free: `.svg`, `.png`, `.jpg` or `.webp` for a picture, `.webm` or `.mp4` for a video. If you replace `logoLeft.png` with `logoLeft.svg`, the style sheet does not have to change.
- When the theme has no `logoLeft`, `logoRight` or `logoFooter`, Tracker uses `header_left`, `header_right` or `footer_left` of `local/logos` in OWLCMS. For the first two, `left` and `right` are used if there are none.
- A theme that has only assets is not in the list of the scoreboards.

### Title font

In the room and on the video stream, the title and the waiting page are in a font named `BigTitle`, as in OWLCMS, or in Arial when there is none. To choose it, put the font file in the
`assets` folder of the theme, and create `css-public/bigtitle.css`. For the video stream, create `css-video/bigtitle.css` too: it can import the other one.

```css
@font-face {
    font-family: 'BigTitle';
    font-weight: 100 900;
    src: url('../assets/BigTitle.woff2') format('woff2');
}
```

Use this file only for the fonts: browsers ignore a font that is in another style sheet of the theme. For a theme made for OWLCMS, copy the files of `local/fonts/` in `assets`,
and change their addresses in `bigtitle.css`.

### Use a theme made for OWLCMS

Its style sheets import those of OWLCMS, and have other addresses for the pictures. Create a theme, then ask Claude to put the design of the one of OWLCMS in it. For example:

> In the theme `settings/themes/Blue`, put the design of `local/css/myTheme/` of OWLCMS in `css-public`, and that of `local/css/myThemeTV/` in `css-video`. Copy the pictures, the logos and the fonts in `assets`.

### Change a single scoreboard

A style sheet that is in the `files` folder of a scoreboard is used by that scoreboard only, whatever its theme, and not for the video stream: for example `settings/rankings/main-hall/files/colors.css`.
It can start with `@import "/local/css/Blue/css-public/colors.css";`.

## Ask Claude

Start Claude in the folder of your Tracker, or in the folder of the theme. Each theme has its instructions for the agents in `AGENTS.md`, which they read by themselves. For example:

> In the theme `settings/themes/Blue`, for the room, change the background to dark blue (#0b1f3a), and make the names and the totals 15% larger. The columns must still fit on a 1920 x 1080 screen.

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

## When the scoreboards change

A theme is a copy: an update of Tracker never changes it. But a new version can have something new on a scoreboard, such as a column, for which the theme has no rules. The home page then
says which themes started from older style sheets. They still work, and you can update them when you want.

The `original` folder of the theme has the style sheets that it started from, so what you changed on purpose can be told apart from what is new. The `AGENTS.md` of the theme explains how
to do it. Start Claude in the folder of your Tracker, while Tracker is running:

> Update the theme `settings/themes/Blue` for the new version of Tracker.

Then look at the scoreboards in the three places.
