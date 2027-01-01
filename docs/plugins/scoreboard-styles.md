# Changing the Style of a Scoreboard

You can have a scoreboard with your own colors, sizes and layout, without writing a plugin. This works for the **No Grid**, **Grid**, **Public** and **Transparent** styles of the
Standard Scoreboard, Lifting Order, Rankings, Multiple Age Groups, Start List, Medals and Attempt Board.

## Sizes and columns

The size of the text, the width of the teams and the columns do not need a copy. They are in the settings of each style, on the home page:

- **Font Size** and **Team Column Width**: if empty, they are those of the style. In the address of the page, they can also have the names used by OWLCMS: `?em=1.2&tw=8`.
- **Abbreviated First Name**: a name of 45 characters or more has the initials of the first names.
- The **Columns** tab shows or hides each of the optional columns. **As in the style** leaves it to OWLCMS and to the style sheets. On a screen held upright, **Show** has no effect on
  most columns, because the style chooses those that there is room for.

The settings also work with the style sheets of a copy, and win over them.

## Make a copy

1. On the home page, open the settings of the scoreboard to start from, such as **Rankings**, **Public**.
2. Choose **Copy As New**. The name suggested is *Copy of Public*: type a better one, such as *Main Hall*.

The copy has its own address, such as `/rankings/main-hall`, and its own style sheets, in `settings/rankings/main-hall/files/`. What you change there
changes only this scoreboard. An open page uses the changes at its next update.

| File | What it is |
|---|---|
| `colors.css`, `results.css`, … | the style sheets that this scoreboard uses |
| `original-colors.css`, `original-results.css`, … | the same files, as they were in OWLCMS when the copy was made. Do not change them. |
| `style-sheets.json` | the style that they come from |
| `README.md` | a summary of this page |

To go back to the OWLCMS version of a style sheet, delete yours.

## Ask Claude

Start Claude in the folder of your Tracker, or in the folder of the copy. For example:

> Read `settings/rankings/main-hall/files/README.md`. In these style sheets, change the background to dark blue (#0b1f3a), and make the names and the totals 15% larger. The columns must still fit on a 1920 x 1080 screen. Change only the files that do not start with `original-`.

Then look at the page, and ask for one change at a time. A screenshot helps.

## Where things are

| To change | Look in |
|---|---|
| the colors: background, good and failed lifts, current and next athlete, medals | the variables of `colors.css` |
| the size of the text, the width of the columns | the variables at the top of `results.css`. For Multiple Age Groups, `resultsMulti.css`, which imports `results.css`. |
| the Attempt Board, except its colors | `attemptboard.css`. The columns and the rows are the grid of `.attemptBoard`, and the sizes are relative to the screen. |
| anything else | the file with a name that ends with `Customization.css`. It is loaded last, so its rules win. |

- The board is inside a shadow root: a style sheet of the page, or of the browser, has no effect on it. These files are the only way.
- A style sheet can hide, move or restyle what is on the board. It cannot add content. For this, [make a plugin](ai-agents.md#starting-from-a-standard-plugin).
- The decision lights have a style sheet of their own, which is the same for all the scoreboards.
- **Mobile-Responsive** has no such files: its copies only have their own settings.

## When OWLCMS changes its style sheets

A new version of Tracker can come with new style sheets. The styles that come with Tracker use them at once. Your copies keep theirs, so they never change
by surprise. When they are not up to date, the log of Tracker says so when the page is opened:

```
[Styles] rankings/main-hall: OWLCMS has changed results.css since this scoreboard was copied.
```

The copy still works, but it may not be right for something new on the board. Ask Claude to bring them together:

> Read `settings/rankings/main-hall/files/README.md`, and follow "When OWLCMS has changed". My Tracker is at http://localhost:8096. Keep my changes, and tell me about the ones that conflict with those of OWLCMS.

Each file has three versions, which is what is needed for this: the original, yours, and the new one at `/owlcms-board/<style>/`.
