# Changing the Theme of a Scoreboard

The Standard Scoreboard, Lifting Order, Rankings, Multiple Age Groups, Start List, Medals and Attempt Board, and the page that has the scoreboard with the start list and the medals, come with two themes:

- **OWLCMS** is the same as in OWLCMS. You can start from it to have your own colors, sizes and layout, without writing a plugin.
- **Mobile-Responsive** adapts to the size of the screen, for the phones and the small tablets. Its Attempt Board is the one of OWLCMS, in the colors of the other Mobile-Responsive scoreboards.

You select one theme and one style for all the scoreboards, on the home page. A scoreboard can also have its own: see [Which theme and style a page has](#which-theme-and-style-a-page-has).

## The styles

A theme has the four styles of OWLCMS:

| Style | In the address | |
|---|---|---|
| **No Grid** | `style=nogrid` | for the warmup area |
| **Grid** | `style=grid` or `grid=true` | the same, with lines and other colors |
| **Public** | `style=public` or `public=true` | for the screens of the room |
| **Transparent** | `style=transparent` or `video=true` | for the video stream: what is behind the scoreboard is seen in OBS |

The second address is the one that OWLCMS uses. Both work.

- This works for the scoreboards, the medals, the start list and the attempt board.
- If an address has more than one, `style` is used first, then `video=true`, then `public=true`.
- **Scoreboard with Start List and Medals** gives its theme and its style to its three pages.
- **Mobile-Responsive** has no styles: with one in its address, the page has the theme selected for all the scoreboards, or OWLCMS.
- As in OWLCMS, the current attempt is at the top with No Grid and Grid only, and the decision section is for Public and Transparent. The settings of each scoreboard can change this.

## Sizes and columns

The size of the text, the width of the teams and the columns do not need a copy. They are in the settings of each scoreboard, on the home page:

- **Font Size** and **Team Column Width**: if empty, they are those of the theme. In the address of the page, they can also have the names used by OWLCMS: `?em=1.2&tw=8`.
- **Abbreviated First Name**: a name of 45 characters or more has the initials of the first names.
- The **Columns** tab shows or hides each of the optional columns. **As in the theme** leaves it to OWLCMS and to the style sheets. On a screen held upright, **Show** has no effect on
  most columns, because the theme chooses those that there is room for.

The settings are the same in all the themes and styles, and win over the style sheets. To have others in another room, see [Different settings in another room](#different-settings-in-another-room).

## Make a theme

A theme is a folder that all the scoreboards share, as in OWLCMS. Yours are in `settings/themes/`, with these folders in each:

| Folder | What it has |
|---|---|
| `settings/themes/<name>/css/` | the style sheets of No Grid |
| `settings/themes/<name>/css-grid/` | the style sheets of Grid. They import those of `css`, and only `colors.css` has more. |
| `settings/themes/<name>/css-public/` | the style sheets of Public, for the room |
| `settings/themes/<name>/css-video/` | the style sheets of Transparent, for the video stream |
| `settings/themes/<name>/assets/` | the logos, the backgrounds, the videos and the fonts, for all the styles |
| `settings/themes/<name>/original/` | the style sheets that the theme started from, to [update it](#when-the-scoreboards-change). No page uses them. |

1. On the home page, open the **Standard Scoreboards** section. At the top, choose **New Theme**.
2. Type a name, such as *Blue*, and select the theme to start from, such as **OWLCMS**.

*Blue* is now in the lists of themes, with the same four styles. Select it in **Theme for all the scoreboards** to use it everywhere, or name it in an address: `/rankings?theme=blue`.

The new theme is a complete copy. What you change in `settings/themes/Blue/` changes all the scoreboards that have this theme. An open page uses the changes at its next update.

**Open Themes Directory**, next to **New Theme**, opens `settings/themes/`. It is only there when the browser is on the computer of Tracker. A folder that you add is a
theme as soon as the home page is opened again.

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
- The colors that are only for the competition are usually in `css-public` and `css-video`, so that the warmup area stays plain. If you want them there too, put them in `css`, or in `css-grid` for the grid.
- If a theme lacks a style sheet, the one of OWLCMS is used, and the home page says which one is missing.

To delete a theme, delete its folder. It is then no longer in the lists, and the scoreboards that had it have the one selected for all the scoreboards, or OWLCMS.

### Which theme and style a page has

The first of these that there is:

| | Theme | Style |
|---|---|---|
| 1 | in the address: `/rankings?theme=blue` | in the address: `/rankings?style=public` |
| 2 | in the settings of the scoreboard | in the settings of the scoreboard |
| 3 | on a phone or a small tablet, Mobile-Responsive | |
| 4 | the one selected for all the scoreboards, which is OWLCMS at the start | the one selected for all the scoreboards, which is No Grid at the start |

- **For all the scoreboards.** At the top of the **Standard Scoreboards** section, select the theme and the style, then choose **Apply**. The addresses without a theme or a style, such as `/rankings` and `/medals`, then have them. Give these addresses to
  the screens: the next competition then only needs another selection. A page that is already open changes once it is loaded again.
- **For one scoreboard.** In its settings, **Theme** and **Style** are empty: it follows the selection for all. Select one and save, and it stays, whatever is selected for all the scoreboards.
- **In the address.** What an address says always wins. Capitals do not matter in the name of the theme, and `theme=mobile` is Mobile-Responsive. An address with a style never has Mobile-Responsive on a phone, which has no styles, unless it also says
  `theme=mobile`.
- **On the home page,** the card says which theme and style its scoreboard has, as in *Default (Blue, Public)*. Its buttons open an address that has the two: you get what the card shows, and the address always shows the same.

The phones and the small tablets are the devices that are used by touch and have a screen smaller than that of a laptop, 1366 x 768, as their browser reports it. All the iPads are, except those of 13 inches. The
computers, the televisions and OBS never are, whatever their size. The page checks this while it shows that it is loading, and only to choose the theme: the style sheets of all the themes adapt to the size of the window.

**After an update from Tracker 4.0**, `/rankings`, `/lifting-order` and `/start-order` have the OWLCMS theme on the large screens. To have the scoreboards of 4.0 on all the screens, with the settings that you saved, select
**Mobile-Responsive** for all the scoreboards, or use `/rankings?theme=mobile`.

### Different settings in another room

Each scoreboard has one set of settings, **Default**. For an exception, such as the warmup area or the main hall, choose **+** on the card, or **Copy As New** in the settings to start from those on the screen. The new settings are for that scoreboard only, and have their own name and address, such as `/rankings/warmup`.
They can have other columns, and their own theme and style:

| In the list of the card | Theme | Style |
|---|---|---|
| Default (Blue, Public) | empty: selected for all the scoreboards | empty: selected for all the scoreboards |
| Warmup (Blue, No Grid) | empty | **No Grid** |
| Main Hall (Gold, Public) | **Gold** | empty |

### Pages that nobody touches

To save the battery of the phones and the work of Tracker, a page stops being updated when it is hidden or when nobody has used it for a long time. With `noExpiry=true` in its address, such as
`/rankings?noExpiry=true`, it never stops. Use it for the screens of the room. The pages for the video stream, which have the style Transparent, never stop.

### A grid in the room

If you prefer the grid, you can open the style **Grid** on the screens of the room. To have it as the Public style of your theme, with its own colors, copy the files of `css-grid` over those of `css-public`. The style
sheets of `css-video` import those of `css-public`, so the video stream then has the grid too. To keep it as it was, see *Another design*, below. Claude can do it.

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
- **Mobile-Responsive** has no such files, and a theme cannot start from it. This is also so for its Attempt Board, which has the style sheets of OWLCMS and other colors.

## Another computer

**Download**, in the settings of a scoreboard, gives a zip file with its settings and its theme. Unpack it in the `settings` folder of the other Tracker.

## When the scoreboards change

A theme is a copy: an update of Tracker never changes it. But a new version can have something new on a scoreboard, such as a column, for which the theme has no rules. The home page then
says which themes started from older style sheets. They still work, and you can update them when you want.

The `original` folder of the theme has the style sheets that it started from, so what you changed on purpose can be told apart from what is new. The `AGENTS.md` of the theme explains how
to do it. Start Claude in the folder of your Tracker, while Tracker is running:

> Update the theme `settings/themes/Blue` for the new version of Tracker.

Then look at the scoreboards in the styles that you use.
