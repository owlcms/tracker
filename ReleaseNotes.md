# OWLCMS Tracker Release Notes
<!-- markdownlint-disable -->

> #### ⚠ It is recommended to update OWLCMS to the latest stable version when updating Tracker.

## 4.1
- 4.1.0: **The standard scoreboards have themes and styles, which they all share.** At the top of the **Standard Scoreboards** section, select a **theme** and a **style** for all of them, then **Apply**. The themes are **OWLCMS**, which is the same as in OWLCMS and is selected at the start, **Mobile-Responsive**, which is the Standard Scoreboard, Lifting Order and Rankings as they were, and those that you make.
  - **The phones and the small tablets have Mobile-Responsive**, and the other screens have the theme that is selected. A small tablet is one with a screen smaller than that of a laptop: all the iPads, except those of 13 inches.
  - **⚠ After an update from 4.0**, `/rankings`, `/lifting-order` and `/start-order` have the OWLCMS theme on the computers, the televisions and OBS. To have them as they were, with the settings that you saved, select **Mobile-Responsive** in **Default Theme** and choose **Apply**, or add `theme=mobile` to the address, as in `/rankings?theme=mobile`.
  - **A theme has the four styles of OWLCMS**: **No Grid**, **Grid**, **Public** for the screens of the room, and **Transparent** for the video stream, where what is behind the scoreboard is seen in OBS.
  - **A scoreboard can have its own theme and style**, for an exception such as the warmup area. They are in its settings, and are empty to follow the selection for all the scoreboards. **+** on the card makes other settings under a name of your choice, and **Copy As New** does it from those on the screen. They have their own address, such as `/rankings/warmup`.
  - The card shows the theme and the style of its scoreboard, as in *Default (OWLCMS, Public)*, and opens an address that has them, such as `/rankings?theme=owlcms&style=public`. An address without them, such as `/rankings`, follows the selection.
  - What the address says always wins. Capitals do not matter in the name of a theme, and `public=true`, `grid=true` and `video=true` work as in OWLCMS. See [Which theme and style a page has](https://github.com/owlcms/tracker/blob/main/docs/plugins/scoreboard-themes.md#which-theme-and-style-a-page-has).
  - **You can make your own themes**, with **New Theme** at the top of the **Standard Scoreboards** section. Your theme is then in the lists of themes. **Open Themes Directory** opens their folder, when the browser is on the computer of Tracker. As in OWLCMS, a theme is a folder that all the scoreboards share: `settings/themes/<name>`. It has the style sheets of each style in `css`, `css-grid`, `css-public` and `css-video`, and its logos, backgrounds, videos and fonts in `assets`. The logos are those of OWLCMS when the theme has none. A theme can also have only `assets`: the scoreboards then look like OWLCMS, with the logos of the theme. You or an AI agent such as Claude can change it. See [Changing the theme of a scoreboard](https://github.com/owlcms/tracker/blob/main/docs/plugins/scoreboard-themes.md).
  - **An update of Tracker never changes your themes.** The home page says when the scoreboards have changed since a theme was made, and an AI agent such as Claude can update it: each theme has the instructions for it, in its `AGENTS.md`.
- 4.1.0: **The OWLCMS theme, and yours, have settings for the sizes and the columns**: font size, width of the teams, initials for the first names of very long names, and a **Columns** tab to show or hide each of the optional columns. For the scoreboards, the start list and the medals. See [Sizes and columns](https://github.com/owlcms/tracker/blob/main/docs/plugins/scoreboard-themes.md#sizes-and-columns).
- 4.1.0: New card: **Scoreboard, Multiple Age Groups**, in the same themes. It shows the rank of each athlete in each of their age groups. On a phone or a tablet held upright, **Mobile-Responsive** only shows the final ranks.
- 4.1.0: New cards: **Start List** and **Medals**, in the same themes.
  - **Medals** shows the finished categories of the session or, during a medal ceremony, those of the ceremony.
- 4.1.0: The decision section of the Standard Scoreboard, Lifting Order and Rankings shows the votes of the jury, and the new votes of the referees in an Adjudication Panel, as OWLCMS does. They are hidden until all have voted, and are not shown if the OWLCMS setting for the jury decisions on the scoreboards is off.
- 4.1.0: New card: **Scoreboard with Ceremonies**. It shows the start list until the countdown to the first snatch, then the scoreboard, and the medals during the medal ceremony, as the public scoreboard of OWLCMS does. It has the same themes. The settings have the address of each of the three.
- 4.1.0: **The Attempt Board is the same as in OWLCMS**, with the same four styles, and in your themes. It can be copied and changed like the scoreboards.
  - It now has the record banner. With OWLCMS 70, the banner names the records; with an earlier version, it only says that there is one.
  - On a phone or a small tablet, it is the same board in the colors of the other Mobile-Responsive scoreboards.
  - Its address is still `/attempt-board`, and it keeps the settings that you saved.
- 4.1.0: Home page: the Attempt Board is in the Standard Scoreboards section. The Attempt Bar and the Lower Third are in the Video section. Their addresses have not changed.
- 4.1.0: Home page: the **?** at the top shows the versions of OWLCMS and of Tracker. The number of cards in a row follows the width of the window.
- 4.1.0: The pages in **Arabic** and **Hebrew** are written from right to left, and the texts of Tracker are translated into these two languages.
- 4.1.0: The standard scoreboards are in the **language** of the home page, unless their settings have one. The buttons of a card open an address with the theme, the style and the language.
- 4.1.0: **Scoreboard with Ceremonies** uses one live connection to Tracker instead of four, so that a browser can show more of them.
- 4.1.0: **Scoreboard with Ceremonies** shows the celebrations of its theme: put `goodLift`, `noLift` and `newRecord` videos or animated pictures in the `assets` folder of the theme.
- 4.1.0: Home page: a separate Tracker lists the **Jury** and **Checkpoints** sections again. Only the Docker image, which is for the cloud, does not have them.
- 4.1.0: Home page: what you choose in the settings of a scoreboard is used each time it is opened, from the dialog or from the card, without having to save it. It is forgotten when the home page is loaded again.
- 4.1.0: **Rankings** does not show the leaders unless you turn them on in its settings, as in OWLCMS: they are already in the rankings.
- 4.1.0: **Copy As New** suggests a new name, such as *Copy of Grid*, then *Copy (2) of Grid*, instead of the name of the original.
- 4.1.0: Fix: The settings saved for the leaders and the records of the Standard Scoreboard, Lifting Order and Rankings are used. Only those in the address of the page were.
- 4.1.0: The pages for the video stream, which have the style **Transparent**, are always updated, even when they are hidden or when nobody has used them for a long time. The other pages need `noExpiry=true` for this, as before.
- 4.1.0-beta04: **The theme and the style are no longer chosen on each card.** They are selected for all the scoreboards, and a scoreboard can have its own in its settings. The list of a card has **Default** and the settings that you add. What you saved for a theme of your own is in the list under the name of the theme. What you saved for the **OWLCMS** theme is there as *owlcms*.
- 4.1.0-beta04: The addresses without a style, such as `/rankings`, have the style selected for all the scoreboards. They were always No Grid.
- 4.1.0-beta04: **Mobile-Responsive** is a theme of all the standard scoreboards, also the Start List, the Medals and the Attempt Board. The phones and the small tablets have it. **None** is no longer in the list of themes: OWLCMS is selected at the start.
- 4.1.0-beta04: The address of a standard scoreboard can name its theme without regard to capitals, `theme=mobile` is Mobile-Responsive, and `style=` has the name of a style.
- 4.1.0-beta03: The cards of the standard scoreboards start with the **OWLCMS** theme.
- 4.1.0-beta02: Updated SvelteKit and other libraries to fix vulnerabilities.
- For plugin authors: a plugin can come with instances that are ready to use (`standardInstances`). See [Instances and settings](https://github.com/owlcms/tracker/blob/main/docs/plugins/instances.md).
- For plugin authors: a plugin that has its own control page can use the default Tracker configuration UI styles, with the light or dark preference of the home page. See [The default Tracker configuration UI styles](https://github.com/owlcms/tracker/blob/main/docs/plugins/architecture.md#the-default-tracker-configuration-ui-styles).

## 4.0
- 4.0.0: OWLCMS 70 adds a `tracker` folder next to `database` and `local`, and opens it with the **Plug-ins** menu entry. A separate Tracker can still be used.
  - A Tracker build is present in the `tracker` folder.
  - `tracker/cache` holds what the Tracker receives from OWLCMS. It replaces the Tracker's old `local` folder.
  - `tracker/plugins` can be used to add the source files of your own plugins; they are built for you.
  - `tracker/settings` has the settings that you save and the files that you upload, for all the plugins.
  - A plugin with the same name as a standard one, such as `tracker/plugins/medal-count`, is used instead of the standard one. If it has only a `config.js`, it changes the options of the standard one.
  - The control panel (version 4.0 or later) keeps both when it updates OWLCMS. If the new version has a different copy of one of your plugins, it asks which one to keep; your settings and files are always copied.
- 4.0.0: **Saved settings have moved** to `settings/<plugin name>/default/`, from `src/plugins/...`.
  - **If you used an earlier 4.0.0 alpha or beta, you need to redo your settings.** There is a new settings mechanism: everything that you save or upload is now in the `settings` folder. Save the options of your plugins again, and create your credentials competitions again with **+**.
- 4.0.0: You can add your own static pages, with their pictures. They are shown as they are, and have no card on the home page.
  - A page that is not part of a plugin goes in `plugins/pages/`. For example, `plugins/pages/sponsors.html` is at `/local/sponsors.html`.
  - A page for a plugin goes in the `files` folder of its settings. For example, `settings/medal-count/default/files/help.html` is at `/local/medal-count/files/help.html`.
- 4.0.0: **Credentials: each competition has its own templates, background and settings.** The Credentials card has a list of competitions. **Open** and the cogwheel, for its options, are for the one that is selected.
  - **+** asks for a name, creates the competition from the standard files, and opens its options.
  - In the options, **Open** uses what is on the screen, saved or not. **Save** saves it. **Close** forgets the options that were not saved. An uploaded file is used right away, without **Save**.
  - **Copy As New** saves what is on the screen, and the files, under a new name. You stay on the competition you were editing.
  - **Download** gives a competition as a zip file, to unpack in the `settings` folder of another Tracker. Passwords are not included.
  - **Delete**, in the options, deletes the settings and the files of the competition, after a confirmation.
  - Everything is in `settings/credentials/<competition>/`, with the templates in `files`. They can be changed there, opened in Excel from the options, or downloaded and uploaded. Tracker asks before replacing one.
  - The address is `/credentials/<competition>` instead of `/credentials`.
- 4.0.0: Credential cards can have a background picture, named `background` (svg, png or jpeg) in the `files` folder of the competition. The Background tab shows it, with a checkbox to turn it off, and buttons to download it and to upload another one. The `img()` function of the credential templates was removed.
- 4.0.0: Fix: In the options of all plugins, a text that was emptied is now used and saved as empty. The saved value was used instead.
- 4.0.0: The preferred names entered in OWLCMS 70 are shown on the scoreboards, the lower third and the jury replays page. The replays page needs Video 3.3.0 for this.
- 4.0.0: **The home page is translated**: the sections, the cards, the buttons, the options dialogs and their messages. The Checkpoints, Jury Replays, Team Rankings, Referee Assignments, Celebrations and team export pages are also translated. The translations come from OWLCMS. Arabic and Hebrew are shown in English.
  - The language is the one of the OWLCMS page when the **Plug-ins** menu entry is used. Otherwise it is the last one chosen in the new drop-down list, or that of the browser. `?lang=fr` can be added to the address.
  - Your own plugins can have their translations in a `translations.xlsx` file. See [Translating a plugin](https://github.com/owlcms/tracker/blob/main/docs/plugins/translations.md).
  - Until OWLCMS connects, the page only shows that it is waiting. If OWLCMS is disconnected later, what is on the page stays there.
  - The language can be selected in the options of the Standard Scoreboard, Lifting Order, Rankings and Attempt Board.
- 4.0.0: Home page: each card has a single **Settings** button, under its description, instead of the **Options** buttons. The buttons next to the platforms were for the same settings: saving them for a platform changed the others.
  - The dialog has an **Open** button for each platform, which uses what is on the screen, saved or not.
  - A platform has a cogwheel only when it has settings of its own, as in Stream Control.
  - In the settings of a platform, **Reset** goes back to the default values, and **Copy As New** prepares a platform before it is added in OWLCMS. A platform that has settings but is no longer in OWLCMS is shown in grey, and its settings can be changed or deleted.
  - In `config-override.json5`, the settings of each platform are together, in a section with the name of the platform. A file from an earlier version is read as it is, and is converted the next time that you save.
- 4.0.0: The language in the address of a page is always `lang`, as in `?lang=fr`. Addresses that have `language` still work. Fix: `?lang=` was ignored by the credentials.
- 4.0.0: The standard scoreboards and documents show the same translated message while they wait for OWLCMS.
- 4.0.0: Team scoreboard: **Export Results**, in the settings, gives a single Excel file with the results of the whole competition: all the sessions and all the platforms, women and men, or the mixed teams if the gender is `MF`. The file has three sheets: the teams in winning order, the athletes grouped by team, and a row for each athlete. There was one file for each platform, format and gender.
- 4.0.0: Team Rankings: **Export Results**, in the settings, gives an Excel file with the results of the championships shown: women, men and mixed teams, with the same points or scores as on the screen. The file has three sheets: the teams in winning order, the athletes who count grouped by team, and a row for each of them. It has all the teams, whatever **Teams Shown** is.
- 4.0.0: Team Rankings: the championships to show are selected with checkboxes, instead of typing their names. When none is selected, all are shown.
- 4.0.0: Fix: Team Rankings follows the team settings of the championship, as OWLCMS does.
  - All the scoring systems work. The total was used, without a warning, for Q-Masters, Q-Youth, Robi, the scores by category and some of the GAMX scores.
  - **Placings counted** decides whether the snatch, the clean & jerk and the total give points.
  - Men's and women's teams, or mixed teams, are only shown if the championship has them.
  - Athletes without a total have a score if the championship includes them.
  - The IMWA rules are used for the Masters, if they are selected in OWLCMS: only the total gives points, and there are fewer points in the categories with one or two athletes.
  - When a team has more athletes than the number who count, those who give the most points are used, not those with the best rank for the total. The age is the one reached in the year of the competition.
- 4.0.0: Fix: Team Rankings: Men, Women and Mixed, in the headings, are in the language of the page.
- 4.0.0: Fix: Team scoreboard: with **Include All Athletes**, the score of a team only had its 10 best men and 10 best women.
- 4.0.0: Fix: The page of the lower third has a transparent background, as the attempt bar does. Video software that does not add its own CSS, as OBS does, showed a light background over the camera.
- 4.0.0: Fix: After loading another competition in OWLCMS, or replacing a flag, a picture or a logo, the browser could show the previous one for up to an hour. It now checks each time that its copy is still good, and downloads only the images that are different.
- 4.0.0: Technical: the Docker image now uses Node.js 26.
- **Migration Notes**, if you ran Tracker 3.x:
  - **Saved settings:** save your defaults again, or move your `.json5` settings files yourself, from `src/plugins/...` to `settings/<plugin name>/default/`.
  - **Plugins and extensions delivered separately**, as add-ons to OWLCMS: put the sources for Tracker 4.0 in `plugins/<name>/`. The `src/plugins/` and `extensions/` folders are no longer used for this.
  - Restart the Tracker after installing or updating a plugin that keeps connections open. The others are used when the page is next opened.

- For those who run Tracker from its sources: `npm run zip -- --standard --checkout <folder>` adds a folder of `plugins/` to the package, as files in its `plugins` folder. See `docs-extra/development/building.md`.
- For plugin authors (see [Make a clock with Claude](https://github.com/owlcms/tracker/blob/main/docs/plugins/clock.md), or [Writing plugins](https://github.com/owlcms/tracker/blob/main/docs/plugins/index.md) for developers):
  - Tracker does not write in the folder of a plugin. The saved settings and the uploaded files are in `settings/<plugin name>/`.
  - A plugin with `instances: true` can have several copies of its settings and files, such as one per competition. The card has a list of them, a cogwheel for the settings of the one that is selected, and **+** to make a new one. If some options are `perPlatform`, each platform also has a cogwheel for its own settings.
  - An option can let the user choose or upload a file (`upload: { accept, maxFileBytes, saveAs }`). Tracker checks and saves the file; no other code is needed.
  - The functions of a plugin receive `instance`, which has the name, the folders, the addresses and the settings of the copy that they work for.
  - An option can be a list whose entries can be added, removed and reordered (`type: 'ordered-list'`).

## 3.6
- 3.6.0: The attempt board says whether the Adjudication Panel or the jury reversed or confirmed the decision, as OWLCMS does.
- 3.6.0: Fix: During a session, team scores that depend on body weight could be wrong when OWLCMS used a language with a decimal comma. Uses tracker-core 2.3.1.
- 3.6.0: Fix: The PDF button on the home page works again.
- 3.6.0: Fix: With a customized team scoreboard installed (for example "France - Équipes"), "Export Results" now opens the export page of the scoreboard it was chosen from. The standard scoreboard previously opened the customized page.
- 3.6.0: For plugin authors:
  - Options can be shown only when other options have given values (`visibleWhen`).
  - Upload actions can limit the file size, ask before overwriting a file, and select the uploaded file.
  - Options declared `perPlatform: true` are saved separately for each platform. Plugins that have some get an Event Settings dialog and one dialog per platform.

## 3.5
- 3.5.1: Lower third: smaller, bottom left by default, with a total column. A Colors tab sets the background and its opacity, the timers and the requested weight.
- 3.5.1: Lower third: breaks show the session and description, then the reason and the countdown, or STOP in orange.
- 3.5.1: The language can be selected for the lower third and the attempt bar.
- 3.5.0: The lower third shows the six attempts, the referee and jury decisions, and jury reviews with their votes, verdict and reason. It stays on the lift until the jury has voted, then for 8 seconds (`holdSeconds`).
- 3.5.0: The attempt bar has the same layout as the OWLCMS current athlete display, and shows jury reviews and verdicts. The `showLeaders` and `showRecords` options, which no longer apply, were removed.
- 3.5.0: During a jury review or a challenge, the attempt board shows the athlete under review with the attempt and weight.
- 3.5.0: Uses tracker-core 2.3.0. With OWLCMS 69.2, a lift reversed by the jury is corrected as soon as the verdict is given.

## 3.4
- 3.4.1: The attempt board shows the same jury and Adjudication Panel labels as OWLCMS, including the new discussion label, and the vote label once the vote is called.
- 3.4.1: `/api/status` now lists the current HTTP and WebSocket endpoints and methods, and reports live WebSocket message counts instead of stale endpoint names and zeroes.
- 3.4.1: Updated GitHub Actions workflows to use Node.js 24.
- 3.4.0: Added a new Credentials plugin. Documentation added in OWLCMS docs, will be published with next OWLCMS prerelease.

## 3.3
- 3.3.2: Security update. Files in the archives received from OWLCMS (flags, pictures, logos, GAMX parameters) can no longer be written outside the tracker's local folders. Uses tracker-core 2.2.1.
- 3.3.2: Updated `adm-zip` and `ws` to fix known vulnerabilities that let a crafted ZIP archive or WebSocket traffic exhaust the tracker's memory.
- 3.3.1: Use OWLCMS rules for handling championship medaling and ranking policy, as well as registration statuses (Guest, Extra) and in-event participation status changes (DNF, DSQ)
- 3.3.0 Use the Vaadin Lumo colors and typography so Tracker looks to be part of the OWLCMS family
  - Dark mode by default to keep the yin-yang dynamics

## 3.2
- 3.2.4: Fixed 3D barbell rendering on the attempt board to use accurate sleeve lengths and bar diameter.
- 3.2.3: You can now put htm/html files in the local directory.  An example is added to load the OWLCMS attempt board and scoreboard in a page with two iframes, which relies on the proxy mechanism to get around sameorigin and cookie issues.
- 3.2.2: Ranks use the same abbreviations as OWLCMS on the standard, lifting order and rankings scoreboards and in the IWF results book. An athlete below the category's qualifying total is shown as DNQ (localized, e.g. NQ in French), a finished bomb-out as DNF, and a doping or disciplinary disqualification as DSQ. Out-of-competition athletes keep the "extra/invited" label. These athletes are listed after the ranked athletes.
- 3.2.2: The best-athlete lists in the results book leave out athletes who are not eligible for individual ranking or who are below the qualifying total.
- 3.2.2: The results and start books show the full year of birth. Only the first digit was shown with OWLCMS 68 and later.
- 3.2.2: Team rankings compute ages again with OWLCMS 68 and later (the age was 0, which affected age-adjusted team scores such as masters).
- 3.2.2: The results and start books no longer show empty parentheses after a technical official who has no federation.
- 3.2.2: Uses tracker-core 2.1.0.
- 3.2.1: The `/proxy` endpoint uses `OWLCMS_URL` immediately when configured. Otherwise it derives the destination from the authenticated OWLCMS connection; requests return 503 with `Retry-After` before that connection is available.
- 3.2.0: The OWLCMS `/proxy/displays/...` route can now be opened locally (for example from OBS or a browser tab) in addition to same-origin Tracker frames such as Celebrations, using OWLCMS's own display access control (token in Accounts mode, display PIN or none in Simple Access mode). Non-display OWLCMS routes (officials and administration pages) and cross-site requests remain refused with 403.
- 3.2.0: Proxied OWLCMS pages from older OWLCMS releases that request `/local/*` assets (such as sounds and fonts) outside `/proxy` are forwarded to OWLCMS based on the `Referer`, without affecting Tracker's own `/local/*` files.
- 3.2.0: Dev and production mode use the same proxy-target behavior: an explicit `OWLCMS_URL` remains fixed, while an unconfigured tracker learns the target from the OWLCMS WebSocket connection.

## 3.1
- 3.1.0: **Works with OWLCMS 69.0 and 69.1.** OWLCMS 69.1 sends fields that OWLCMS 69.0 does not; the scoreboards show the columns that need them only when the fields are present. With OWLCMS 69.0, scoreboards show the score and the medal rank, without the kg columns and with the year of birth instead of the Age. Uses tracker-core 2.0.1.
- 3.1.0: The standard, lifting order and rankings scoreboards show score-based medals as OWLCMS does: the score column (e.g. Q-masters), the medal rank, and the Age instead of the year of birth. Total-medal athletes in the same session keep their Total rank and a blank score.
- 3.1.0: New options `showKgLeader` (kg to take the lead) and `showKgDelta` (kg to move up one rank), both on by default (OWLCMS 69.1).
- 3.1.0: The rankings scoreboard orders score-medal categories by medal rank.
- 3.1.0: With OWLCMS 69.1, the snatch and clean & jerk rank columns are hidden when no displayed championship awards lift medals.
- 3.1.0: Scoreboard URLs accept a hidden `noExpiry=true` parameter (for OBS or kiosk displays) that disables the inactivity overlay, hidden-tab SSE pause, and server-side idle reaping.

## 3.0
- 3.0.0: **Requires OWLCMS 69.** The tracker now uses tracker-core 2.0, which only accepts protocol 69.0.0 or later. OWLCMS 66, 67 and 68 send protocol 64.0.0: the tracker shows a "Protocol Version Mismatch" message on its home page and ignores their data. Update OWLCMS and the tracker together.
- 3.0.0: Scoreboards now display a decision block same as OWLCMS 69.
- 3.0.0: Saved passwords and tokens (Replays token, OBS WebSocket password, OBS stream key, Checkpoints secret) are encrypted with the key in `~/.owlcms/tracker.aes`
  - Key is created on first use
  - Values saved in plain text by earlier versions are encrypted when the tracker starts.
  - The configuration page and the Checkpoints page send options in the request body instead of the URL.
- 3.0.0: Jury Replays and the OBS Streaming and LED Wall plugins can use Video viewer tokens. The OBS plugins have a `Replays token` setting and
  accept HTTPS replay-server addresses.  *The replay tokens are not required unless the Replays application has been used to generate tokens*
- 3.0.0: Security: the `/proxy` route to OWLCMS only forwards to the configured OWLCMS address and only serves the tracker's own pages (such as the celebrations frame); opening `/proxy/...` directly or from another site is refused. 
  - Celebrations: the scoreboard option accepts an OWLCMS path such as `/displays/scoreboard?fop=A&token=...`, shown through the proxy.
- 3.0.0: Attempt board: plates, collars and bar follow the changes made on the OWLCMS technical controller page. The tracker uses the equipment and the bar selected by OWLCMS (requires OWLCMS 69.0.0-beta03).
- 3.0.0: Attempt board: new `threeDPlates` option (on by default) shows the bar and plates in 3D, as on the OWLCMS attempt board with the `3DattemptBoard` feature switch. The `platesGallery` option shows all plate loadings and bar colors for checking the display.
- 3.0.0: Attempt board: the team flag has a thin white border, as on the OWLCMS attempt board.
- 3.0.0: New Checkpoints page: periodically copies the current competition database and changed logs from OWLCMS 69 into a recovery folder. Checkpoint updates are extracted once into a temporary folder; the newest database is made available first, while the checkpoint cursor advances only after the logs are merged and older databases are cleaned up.
- 3.0.0: Attempt board shows the referee lights, the jury votes and the jury decision as the OWLCMS attempt board does (options `showJuryVotes` and `juryCardSeconds`).
- 3.0.0: Attempt board: referee lights are rectangles as on the OWLCMS attempt board. A jury or panel review shows the jury votes, then a jury card with the final decision ("New Record!" instead of "Good Lift" when a record was set). The team name and the athlete picture stay visible during decisions.
- 3.0.0: Attempt board: the break countdown is shown only when OWLCMS shows it (not for indefinite breaks), and ceremony titles (introductions, medals) are shown during a countdown.
- 3.0.0: Break countdowns no longer reach zero early, and pages opened right after a restart or a reconnection no longer show untranslated keys (`!Group_number`, ...). See tracker-core 2.0.0-beta01.
- 3.0.0: Pages that produce documents (results books, protocols) ask OWLCMS for fresh copies of flags, logos and pictures before generating, without disconnecting OWLCMS.

## 2.22

- 2.22.5: Security: the Docker image is rebuilt on the latest `node:22-alpine` base to pick up the Node.js 22.23.4 security release (October 21, 2026).  fly.io users should update.
- 2.22.4: Medal Count uses each OWLCMS championship's medal settings (all three events, total only, or lifts only) and lists the lifts per championship when settings differ. Removed the obsolete medal override options.
- 2.22.3: Medal count, referee assignments, and jury replays: session dates and times sent as ISO strings are now displayed and sorted correctly.
- 2.22.3: Open-ended categories are consistently displayed as `+110`, whether OWLCMS sends `>110` or `110+`.
- 2.22.0: Additiona documents plugin to compute the number of medals needed before a meet.

## 2.21

- 2.21.3: Fix lazy loading of gamx tables
- 2.21.2: `npm run zip`: `--timestamp` is now required to add a timestamp to the semver metadata.
- 2.21.1: Documentation and scripts update.
- 2.21.1: Fetch logos even if database is empty.
- 2.21.0: Added a Celebrations plugin to show an OWLCMS scoreboard and videos on good, bad, and record lifts.
- 2.21.0: Helper texts shown under the fields.

## 2.20

- 2.20.3: Correctly use case-sensitive asset URLs (e.g. for flags).
- 2.20.2: Team rankings can now be limited to top N teams and can be forced to show only total points.
- 2.20.1: Countdown timers resync correctly on reload during a break by anchoring to the server's absolute end time instead of a cached remaining-time snapshot.
- 2.20.0: Use improved tracker-core for initial resource load and spurious connection handling.

## 2.19

- 2.19.6: Fixes for vertical layout and more robust scoreboard timers.
- 2.19.5: Show snatch and clean-and-jerk ranks for three-medal events; fix the leader-from-previous-sessions header.
- 2.19.4: Hide the record block on scoreboards during breaks, ceremonies, and done states when there is no current athlete.
- 2.19.3: Fix behavior and use translations when the announcer goes to "No Session" and starts a new one.
- 2.19.3: Handle record attempts and new records on scoreboards.
- 2.19.2: Handle the before-intro, intro, and before-snatch transitions correctly in scoreboards.
- 2.19.1: Fix scoreboard timer behavior between stop and decision.
- 2.19.0: Scoreboards correctly track closed tabs and log the number of connected users.

## 2.18

- 2.18.12: Idle scoreboard tabs now release their server SSE stream after a five-minute hidden grace period. A hidden or quiet tab flushes everything else about the session after 30 minutes and prompts the user to reload.
- 2.18.11: Authentication fixes; keys are systematically compared. An empty Tracker key disables authentication.
- 2.18.10: Logging cleanup to show at-a-glance status of a simulation feeding Tracker.
- 2.18.9: Standard scoreboards now behave correctly with large sessions and on smaller devices such as phones; also includes portrait-mode fixes.
- 2.18.9: Scoreboards in the default bundle no longer hide the down signal too early.
- 2.18.8: Use the more general label "Open" for opening a plugin from the Options page.
- 2.18.7: Removed an unfinished partial implementation of plugins that would run on server startup. This will be redone with better use cases.
- 2.18.6: Plugin option defaults can now be saved from the options modal using a built-in "Save as Defaults" button. Overrides are persisted as `config-override.json5` with comments and trailing commas. The legacy `config-override.js` format is no longer loaded; re-save defaults from the modal to migrate.
- 2.18.6: Fix a bug where comma-separated string defaults (e.g. `'S,J,U,V'`) were truncated when handling defaults.
- 2.18.5: Move plugin-specific unit tests into their plugin or submodule.
- 2.18.4: Stale provisional records that do not match the current event are no longer included in the results book.
- 2.18.3: Map flag files for countries and North American provinces, states, and territories from the full name to the two-letter jurisdiction or three-letter IOC code. For example, Ontario can be found under `ON.svg` and Australia under `AUS.svg`.
- 2.18.2: Packaged plugins can now provide editable `config-override.js` files for runtime option defaults.
  - Custom zip packaging copies hand-authored override files and generates missing ones for selected plugins with options.
  - OBS packages include override files for install-specific host, path, platform, and scene defaults.
- 2.18.1: Add timestamps to packaged ZIPs because the version number shown is that of Tracker, not the included plugins.
- 2.18.0: Include a marker file indicating that a non-standard build was created using `npm run zip`.
  - The file includes the plugins included, to provide correct warnings or errors when updating/importing.
- 2.18.0: Review the `npm run zip` command options for packaging a custom Tracker.
  - `--standard` includes only the built-in plugins from the default checkout.
  - `--include` adds plugins or extensions by display name.
  - `--include-category` and `--include-categories` add plugins or extensions by the category declared in `config.js`.
  - `--submodule` and `--submodules` add whole submodules.
  - Use commas to separate listed items.
  - Selection is additive.
  - Extensions must be selected explicitly with `--include` or `--include-type`.
  - Selecting an extension automatically pulls in its base plugin.
  - Zip filenames created with `npm run zip` use a stable asset name by default, for example `owlcms-tracker_2.18.0.zip`; pass `--timestamp` to append timestamp metadata.
  - `--name <metadata>` appends control-panel-preserved package metadata before the timestamp, for example `owlcms-tracker_2.18.0+documents.2026-05-12.14h37.zip`.

## 2.17

- 2.17.2: Improve the jury plugin's recording and trimming status display. Requires Replays 2.3.4.
- 2.17.1: Adding plugins requires restarting the server to avoid running `initialize()` too often.
- 2.17.0: Tracker now receives the mapping between country names and IOC country codes.
- 2.17.0: If a team name is a country name and the flag is not available under that name, the flag is looked up using the IOC code.

## 2.16

- 2.16.0: Added the Jury Replays user-interface plugin. Requires Replays 2.2.2.
- 2.16.0: Category ordering can now be overridden and extended. See the top-level `README.md`.

## 2.15

- 2.15.0: Changed the entry-page cards to use a tabbed look and responsive one- or two-column layout.
- 2.15.0: Team scoreboards now allow overriding the SMHF Sinclair and Age Factor options.
- 2.15.0: Tracker now uses Sinclair 2028 if selected in OWLCMS; SMHF retains its own specific options.
- 2.15.0: The Tracker title on the entry page switches to the competition name as soon as it is available.

## 2.14

- 2.14.2: The team-scoreboard toggle between fixed team order and ranking order now works.
- 2.14.1: Team-scoreboard result exports now include membership and body weight.
- 2.14.0: Remove hard-coded timer values and obey directives from OWLCMS.

## 2.13

- 2.13.2: Fix the on-demand database refresh issue.
- 2.13.2: Verify that Championship entities work correctly.
- 2.13.1: Fix a Linux race condition that prevented entry-page cards from showing the full language list.
- 2.13.0: The referee-assignment document plugin now requests a database refresh so it matches master-database changes.

## 2.12

- 2.12.0: Fix packaging of combined plugins with shared content.

## 2.9

- 2.9.0: Remove large unnecessary dependencies specific to some plugins; Puppeteer is no longer included by default.
- 2.9.0: Plugins and extensions can specify additional dependencies that are not part of the base build.
- 2.9.0: Additional dependencies listed by plugins and extensions are included in ZIP distributions.

## 2.8

- 2.8.3: Extensions now inherit the base scoreboard's default values.
- 2.8.3: Refactor the team-scoreboard extension mechanism.
- 2.8.2: Share attempt-bar presentation and backend for unified translations on all scoreboards.
- 2.8.2: Add a thin border to scoreboard flags when the flags contain black.
- 2.8.1: Fix flags for team and standard scoreboards.
- 2.8.0: Support team-scoreboard extensions for additional scoring formulas.

## 2.7

- 2.7: Improve contrast and add visual cues for bad lifts on scoreboards.
- 2.7: Scoreboard translations come from OWLCMS without fallbacks.
- 2.7: Reorganize plugins into subfolders to facilitate connecting submodules with additional plugins, such as IWF Books.
  - Plugins are still shown on entry page based on the category in config.js.
