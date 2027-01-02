# Sidecar Tracker and Drop-in Plugins

Status: January 2027. Target: owlcms 70. Steps 1, 2 and most of step 4 of the [order of the work](#order-of-the-work) are implemented; step 3 and the cloud are not. The
plugin loader was first tried in a scratch copy (see [Trial](#trial)). Points marked *proposed*, and the [open points](#open-points), still need a decision.

## Goals

- **Sidecar.** Tracker is delivered with owlcms and runs next to it, including when owlcms runs in the cloud. Features can
  then move from owlcms to standard Tracker plugins.
- **Separate Tracker stays.** It is still installed on its own, for example to run scoreboards at another location. The
  sidecar works like a separate installation, with as few differences as possible.
- **Plugins without a build.** Users add a plugin, extend a standard one, or add variants such as templates by putting files
  in one folder. No development tools are needed.
- **Enhanced releases.** Books and OBS are not in the normal sidecar. A user who adds them can save the owlcms installation
  as a zip, and others can install that zip.

There is no backward compatibility: plugins and extensions are released again for this layout, in a new major version of
Tracker.

## Terms

| Term | Meaning |
|---|---|
| standard plugin | compiled into the Tracker release |
| drop-in | anything the user puts in the plugins folder |
| full plugin | a drop-in with its own pages, such as books |
| extension | a drop-in that uses the pages of another plugin, or adds files to a standard one |
| instance | the saved settings and the uploaded files of a plugin. Some plugins have several, such as one per competition |

## Folders

```
owlcms 70.x/                         tracker 4.x/
  database/
  local/
  tracker/
    plugins/          authors'         plugins/          authors'
    settings/         user's           settings/         user's
    cache/            Tracker's        cache/            Tracker's
    build/                             build/
    node_modules/                      node_modules/
    start-with-ws.js                   start-with-ws.js
```

The `tracker/` folder of the sidecar has the same content as a separate installation:

| What | Folder |
|---|---|
| Plugins and extensions, as written by their authors | `plugins/` |
| What the user saves and uploads for the plugins | `settings/` |
| What Tracker fetches: flags, logos, pictures, GAMX tables | `cache/` |
| Drop-ins prepared by the loader | `cache/plugins/` |

- **owlcms and Tracker do not share folders.** owlcms needs nothing inside `tracker/`, and its `local/` folder, which overrides
  the files of owlcms, does not override those of Tracker. Tracker receives flags, logos and pictures from owlcms by the
  connection, as a separate one does.
- User files are not put in `local/` for two more reasons. owlcms serves everything there at `/local/...`, which would include
  saved settings with encrypted passwords. It can also store that folder in its database, and in the exports.
- The content of `plugins/` and `settings/` is the same in both, and can be copied from one to the other.
- **`plugins/` is only read by Tracker.** It has the code that the user installed, and `categories.json` and `pages/`, which the user puts
  there. It is kept on updates and included in zips.
- **`settings/` is written by Tracker,** and has no code. It is always kept on updates, and included in zips.
- **`cache/` belongs to Tracker.** It can be deleted while Tracker is stopped, and is neither copied nor zipped. Resources
  are fetched again when owlcms connects, and drop-ins are prepared again.
- `extensions/` and `src/plugins/` are no longer in the package.

Files that users have today are moved once. The release notes give this table:

| Today | New place |
|---|---|
| `local/credentials/*.xlsx` | `settings/credentials/<competition>/files/`, once the competition is created with **+** |
| `local/obs/Obs.json` | `settings/OBS/<competition>/files/` |
| `extensions/<name>/` | `plugins/<name>/`, as released again |
| `src/plugins/<path>/config-override.json5` | `settings/<name>/default/config-override.json5`, such as `medal-count/` |
| `local/stream-control/<extension>/` | `settings/OBS/<competition>/files/` |
| `categories.json`, `extensions/landing-page/categories.json` | `plugins/categories.json` |
| HTML pages added in `local/`, with their pictures | `plugins/pages/` |

The address of the pages does not change: `/local/<name>.html`. Tracker looks in `cache/`, then in `plugins/pages/`. The
files that the user uploads to a plugin are in the `files/` folder of its instance, and are at `/local/<plugin>/files/<name>`,
or `/local/<plugin>/<instance>/files/<name>`.
The files of the [themes](#themes) of the user are at `/local/css/<theme>/`.
Nothing else in `plugins/` or `settings/`, and nothing in `cache/plugins/`, can be read at a `/local/` address.

The `img("name")` function of the credential cards is removed, with its folder `local/img`. No standard template uses it.

## What users put in the plugins folder

What changes a standard plugin is in a folder with the name of that plugin, which is also its address: `credentials/`,
`medal-count/`, `team-scoreboard/`. The folders that group the plugins in the sources are not used: users cannot know them.

| To | Add |
|---|---|
| add books | `books/` |
| add OBS | `OBS/stream-core/` |
| change the name, options or scoring of a standard plugin | `<name>/config.js`, such as `medal-count/config.js` |

The settings and the files of the user, such as the graphics of OBS or the credential card templates for a meet, are not there: they are made
with **+** or saved from the pages, and are in `settings/`.

How a folder is understood:

| Folder | Meaning |
|---|---|
| name of a standard plugin, without pages or helpers | changes that plugin, such as its options |
| name of a standard plugin, with pages or helpers | replaces that plugin |
| other path, `config.js` with `delegateTo` | extension, with its own name and address |
| other path, `config.js` without `delegateTo` | full plugin |

- The name of the last folder is the address of the plugin, as today. Two plugins with the same name are an error,
  except when `plugins/<name>/` replaces a standard one: the second is refused, and the message names both paths. Today, the
  last one wins without a message.
- `delegateTo` can name a standard plugin or a drop-in. Drop-ins that others extend are loaded first.
- `plugins/` wins over the build. A plugin with the name of a standard one replaces it as a whole, also for the extensions and
  the instances that use it: nothing of the standard one is used. Removing the code from the folder brings the standard one
  back, with the same settings.

## Home page sections

Both installations contain all the standard plugins, but the sections are not in the same order. In the sidecar, what owlcms does
not have comes first. A separate Tracker is mainly for scoreboards, so Jury and Checkpoints come last. The Docker image, which is for
the cloud, is built without Jury and Checkpoints: they belong on the computer of the competition.

| Section | Plugins | Position in the sidecar | Position in a separate Tracker |
|---|---|---|---|
| Documents | credentials, medal count, referee assignments, books when added | 1 | 4 |
| Video | celebrations, attempt bar, lower third, OBS when added | 2 | 5 |
| Jury | replays | 3 | 6 |
| Team Scoreboards | team rankings, team scoreboard | 4 | 2 |
| Standard Scoreboards | standard scoreboard, lifting order, rankings, multiple age groups, start list, medals, scoreboard with start list and medals, attempt board | 5 | 1 |
| Attempt Information | none of the standard ones: for the plugins of the user that are in this section | 6 | 3 |
| Checkpoints | checkpoints | 7 | 7 |

- A section without a plugin is not shown.
- Hidden means not listed: the pages still open at their address, and extensions can use them.
- Users choose the sections to show, in both installations. The choice is kept in `plugins/categories.json`, which wins over
  the table above. The home page has a dialog for it (*proposed*); the file can also be edited.

## Adjusting plugins

**Standard plugins are changed only by extensions.** They are compiled into the release, so there is no source to edit. An
extension can change the name, the options, the team scoring, the templates and the graphics, where the plugin supports them.
It cannot change the layout of a page.

**Books are edited in place.** The user unzips the plugin into `plugins/books/`. In an emergency at a competition, the files
are edited there, and the change is used when the page is reloaded. If an edit has an error, the last good version stays in
use.

Permanent fixes are made afterwards in the original plugin, and released. A new delivery replaces the folder: edits made on
site are not merged. The saved settings are in `settings/`, and stay.

## Templates and instances

Some plugins are set up for each competition, with files that the user changes. They have one card, with a list of
competitions. Each competition is an instance: a copy of the files and of the settings. The credentials and OBS
work this way.

| Part | Credentials | OBS |
|---|---|---|
| the code, the options and the pages | in the build, `documents/credentials` | `plugins/OBS/stream-core/` |
| the template: what a new instance starts with | `template/` next to the code | `template/` next to the code |
| an instance: `config-override.json5` and `files/` | `settings/credentials/<competition>/` | `settings/OBS/<competition>/` |

The user does not see the template on the home page.

- A plugin declares `instances: true` in its `config.js`. The addresses are `/<plugin>/<instance>`, such as
  `/credentials/<competition>`. The plugin itself has no page. Two plugins can have instances with the same name. OBS declares
  `instances: 'OBS'` because its code is in a subfolder, and its addresses start with the name of its folder.
- The scoreboards that have themes also declare `instances: true`. Each comes with one instance, `default` (`standardInstances`), which the user does not delete. The others are exceptions that the user makes with **+** or **Copy As New**, each for one
  scoreboard. The themes are not instances. See [Themes](#themes).
- The other plugins have a single instance, in `settings/<plugin>/default/`. It is made when something is saved or uploaded, or from the
  `template/` folder of the plugin when there is one. The user does not see the word `default`.
- An instance has no code, only settings and files. The folders are read again when the home page or a page is opened, so an
  instance can be unpacked or deleted while Tracker runs.
- The functions of a plugin receive `instance`, with the name, the folders and the settings of the instance that they work for, and pass it on
  to those that need it. `docs/plugins/instances.md` describes it.
- The name typed by the user is `name` in `config-override.json5`. Without it, the name of the folder is used.
- **+** creates an instance from the template, selects it and opens its settings. It never replaces one.
- The settings (the cogwheel) always start from what is saved. **Open**, in the settings, uses what is on the screen. **Save** saves it.
  **Close** only closes. Files are uploaded immediately. **Open**, on the card, uses what is saved.
- **Copy As New** saves what is on the screen under a new name, with the files. The dialog stays on the original, whose saved
  settings do not change.
- **Download** gives an instance as a zip, for the `settings/` folder of another Tracker, without the passwords.
- **Delete**, in the settings, deletes the folder of the instance after a confirmation. There is no undo.
- Corrections to the template come with updates, and are for new instances only.
- An update of OBS replaces `plugins/OBS/`. The competitions are in `settings/OBS/`, and stay.

Extensions stay as they are for the plugins that others change with code, such as `teams/team-scoreboard`.

## Themes

A theme is how the scoreboards look. As in owlcms, the scoreboards share it. The seven that have themes are the standard scoreboard, the lifting order, the rankings,
the multiple age groups, the start list, the medals and the attempt board.

owlcms stays as delivered: the customization is done in Tracker. What owlcms has, such as its logos, is used when Tracker has nothing else.

| What | Where |
|---|---|
| standard theme: OWLCMS | in the release, copied from owlcms during development (`npm run owlcms-board`) |
| style sheets of a theme of the user, for its four styles | `css/`, `css-grid/`, `css-public/` and `css-video/` in `settings/themes/<name>/` |
| the style sheets that it started from | `settings/themes/<name>/original/` |
| logos, backgrounds and videos of a theme | `settings/themes/<name>/assets/` |
| a style sheet for one scoreboard only | `files/` of its instance |

- **Four styles.** A theme has the four styles of owlcms, because they share the logos and the pictures:
  `css/` (No Grid), `css-grid/`, `css-public/` and `css-video/` (Transparent). In an address, they are `style=nogrid`, `grid`, `public` and `transparent`, or `grid=true`, `public=true` and `video=true` as in owlcms.
  The settings of the instance are the same for the four.
  - The standard theme has the same four folders, which are the styles `nogrid`, `grid`, `public` and `transparent` of owlcms.
  - As in owlcms, `css-grid/` imports `css/`. People who want a grid in the room copy it over `css-public/`.
  - *TV is a simple override:* the style sheets of `css-video/` import those of `css-public/`, and remove the background.
  - *TV is a different design*, such as a frame: they do not import them.
- **A theme works alone.** All its links stay within the theme, and Tracker adds nothing to them: what a page shows is what the files say. When a style sheet is missing, the one of owlcms is
  used so that the screen is not blank, and the home page says so.
- **Updates.** A theme is a copy, so an update of Tracker does not change it. An LLM does the merge, as the `AGENTS.md` of the theme says, from `original/`, the theme, and the style sheets of
  the running Tracker in `/owlcms-board/`. The home page says when `original/` is no longer the standard theme of this version.
- **Order.** The file of the instance is used first, except for the video stream, then that of the theme.
- **Addresses.** `/local/css/<name>/<folder>/` and `/local/css/<name>/assets/`, the same as on the disk. `/rankings/nogrid`, `/rankings/grid`, `/rankings/public` and `/rankings/transparent`, named after the styles of owlcms, are
  redirected to `/rankings?style=nogrid` and so on, and `/rankings/<theme>` to `/rankings?theme=<theme>`, when there is no instance with this name.
- **Assets** have the same names in all the themes, such as `logoLeft` and `background`, so that other plugins can use them. `logoLeft`, `logoRight` and
  `logoFooter` are the logos of owlcms when the theme has none.
- **Title font.** `bigtitle.css`, in `css-public/` and `css-video/`, is loaded by the page, because browsers ignore the fonts of a shadow root. Its font files are in `assets/`. owlcms has it in `local/fonts/`.
- **In a plugin.** An option with `themeAssets: true` offers all the themes of the user, also those that only have assets. Stream Control has one: its graphics are those of the
  theme, then those of the competition, and its uploads go in the theme. Its scoreboards are those of Tracker in this theme, or else in the theme for all the scoreboards; without a
  theme, those of owlcms. The room TV has the style Public, and the streams and the LED wall the style Transparent. The plugin gets the folder from `assetsFolderOf(theme)` in `$lib/server/theme-assets.js`.
- **Theme or settings.** The colors, pictures and layout are in the theme. The columns, the sizes, the leaders and the records are settings of each instance, and win over the theme.
- **The look and the instances are separate.** The look is a theme and a style, which all the scoreboards share. An instance has the options of one scoreboard. Its **Theme** and **Style** options are empty when they follow the selection for
  all the scoreboards, and are otherwise pinned by **Save** or **Copy As New**. One function decides, `lookOf` in `$lib/scoreboard-themes.js`, for the pages and for the cards: what the address asks for, then what is pinned, then Mobile-Responsive on
  a phone or a small tablet, then what is selected for all the scoreboards, in `settings/themes/settings.json5`, then OWLCMS and No Grid. What is saved is never the result (`forPage` in `buildOptions`).
- **What you see is what you get.** A card shows the theme and the style that its instance has, and opens an address that has both. An address without them follows the selection.
- **Phones and small tablets.** Only the browser knows the size of the screen, and most iPads say that they are Macs: the server sends the options for both (`smallScreenOptions`), and the page chooses while it shows that it is loading
  (`isSmallTouchScreen` in `$lib/small-screen.js`).
- **Mobile-Responsive on all the cards.** The medals and the start list use the rows of the boards of owlcms, in components of Tracker. The attempt board is the one of owlcms in other colors, so that the scoreboards
  are consistent on a phone.
- **Stream Control** names the theme of the competition and the style in its addresses, such as `/rankings?theme=blue&video=true`.
- **New Theme**, at the top of the Standard Scoreboards section, makes a theme. **Open Themes Directory** opens `settings/themes/`. It is only shown when the browser is on the computer of Tracker:
  elsewhere the folder cannot be opened.
- Since they are in `settings/`, the themes are kept on updates and included in zips. **Download** of an instance includes the theme that it has.

`docs/plugins/scoreboard-themes.md` describes how to make one. What remains is in the [open points](#open-points).

## Saved settings

Settings saved from the pages go in `config-override.json5`, in the folder of the instance. The release contains no such files: the
defaults are those of the plugin's `config.js`.

- Passwords are encrypted with a key that stays in the user's home folder. They are not readable on another computer, and
  must be entered again after installing from a zip.

## Plugin loader

The loader is part of the Tracker server, in both installations. It does at run time what the build does for the standard
plugins.

| Step | Source (books) | Compiled (OBS) | Extension without code |
|---|---|---|---|
| find and register | yes | yes | yes |
| link `$lib` and package imports | yes | yes | nothing to link |
| translate `.svelte` pages | yes | done before delivery | no pages |

### Preparing a drop-in

1. Each top-level folder of `plugins/` is one unit, because its plugins can share files.
2. When a page is opened, the loader compares a signature of the unit with the one in use. The signature covers the names,
   sizes and dates of the files, the versions of Tracker and Svelte, and the location of the installation. The location is
   needed because the prepared files contain absolute addresses.
3. If it changed, the unit is prepared in `cache/plugins/<unit>/<signature>/`:
   - `server/` has the JavaScript files, with `$lib/...` replaced by the address of the file in `build/lib/`. The other
     files, such as templates and graphics, are not copied: `import.meta.url` gives the address of the original file;
   - `client/` has the pages and what they import, translated, with imports pointing to the shared browser files.
4. The new version is used only when all of it is ready and its server files are loaded. If there is an error, the last good version stays in use, also
   after a restart.

A new version has a new address, so Node and the browsers load it without a restart. `?raw` imports are supported. Other Vite
features, such as `import.meta.glob`, are not.

### Shared browser files

A second build step publishes Svelte and the client part of `$lib` under fixed names, in `/plugin-runtime/`. All drop-ins use
this one copy of Svelte. Loading a second copy makes the pages fail.

The scoreboard page mounts the page of a drop-in through a small component from these files, and passes it new data.

`/plugin-runtime/` and `/plugins/` are reserved addresses.

### Shared server state

Drop-ins use the files of `build/lib/server`, which are separate from the copies inside the bundle. Anything that both must
share is kept on `globalThis`. The hub and the event broker already do this; `cache-epoch.js` must too.

### Reloading

| Drop-in | When it changes |
|---|---|
| books, extensions, templates | used when the page is next opened |
| plugin that holds connections or listeners, such as the OBS core | used after a restart; the home page says that a restart is needed (*proposed*) |

The OBS core has no way to stop its listeners and connections. Reloading it would leave two running. Such a plugin declares
`reload: 'restart'` in its `config.js` (*proposed*).

### Errors

The home page shows the errors, with the file and line, and says which version is in use. For example: "books: error in
`iwf-startbook/sections/TitlePage.svelte` line 109, using the previous version".

An error in one unit does not affect the others.

### Development mode

The loader works in the same way. `npm run dev` first makes the shared browser files and `build/lib`, so the development server is
started again after a change in `src/lib` that a drop-in uses. It is also started again after a change in OBS, which cannot be
reloaded. The standard plugins are in `src/plugins`. Books and OBS are separate git repositories in `plugins/books` and
`plugins/OBS`, which the tracker's repository ignores.

### Making the sidecar

The development server is for changing Tracker. The sidecar is a real package, made and tested before it is delivered.

- **Tracker makes the package.** `npm run zip -- --standard --local` follows the steps of a release, but takes
  `../tracker-core` as it is, and publishes nothing. The package is made again only if a source file changed. Tracker does not
  know who uses it.
- **owlcms fetches it.** In the owlcms repository, `scripts/install-tracker-sidecar.sh` has the package made and unpacks it in
  `owlcms/tracker/`. With `--dev`, it goes in `owlcms/tracker-dev/`, which git ignores. It replaces the program and keeps
  `plugins/`, `settings/`, `cache/` and `logs/`.
- **The "owlcms + tracker sidecar" launch entry** of owlcms does this in `owlcms/tracker-dev/`, then starts both.
  "owlcms + tracker" starts the development server instead. Both use port 8096, so only one of them runs at a time.
- **owlcms adopts it by committing `owlcms/tracker/`,** without `plugins/`, `settings/`, `cache/` and `logs/`. The release
  script of owlcms does it when the sources changed. Each commit of owlcms gives the tracker that it runs with.

`package.json` in the package gives the commits of Tracker and tracker-core it was made from. The release script of owlcms
stops if either has changes that are not committed or pushed.

Books and OBS are tested by putting links to their repositories in `owlcms/tracker-dev/plugins/`.

## Source and compiled plugins

- **Books are delivered as source,** so that they can be edited on site.
- **OBS is delivered compiled.** What changes from meet to meet is in the instances, read at run time.

`scripts/compile-plugin.mjs` (*not written yet*) prepares a compiled plugin. It translates each `page.svelte` to `page.svelte.js`, keeps the other
files, and leaves out tests and documentation. It does not hide the rest of the code. `$lib` imports are linked by the loader.

Translated pages depend on the internals of Svelte. A compiled plugin therefore works only with the Svelte version it was
compiled with, and is compiled again when a Tracker release changes that version.

Each delivered plugin has a `plugin.json` (*proposed*):

```json
{ "name": "OBS", "version": "1.0.0", "tracker": ">=4.0.0 <5.0.0", "svelte": "5.39.10" }
```

`svelte` is present only when compiled. If a version does not match, the plugin is refused, with a message that gives both
versions.

### Libraries

Users do not run `npm install`: it needs a connection, and gives other versions than those that were tested. The package has a
small `node_modules`, made by `scripts/bundle-dependencies.js`: each library that Tracker loads is bundled in a few files, under
its own name. The package is about 3 MB, 16 MB unpacked, instead of 31 MB and 160 MB. The licenses are in
`node_modules/LICENSES.txt`.

Drop-ins can import these libraries: `@owlcms/tracker-core`, `svelte`, `exceljs`, `puppeteer-core`, `adm-zip`, `json5`, `ws`,
`obs-websocket-js`, `mustache` (for the OBS templates), `angular-expressions`, `http-proxy-middleware`, `acorn` and
`magic-string`. A plugin that needs any other library has to include it in its own code. PDFs need Chrome, as today.

## Sidecar

The sidecar is a Tracker package, unpacked unchanged in `tracker/`. It is committed in the owlcms repository, and is part of the
owlcms zip. Tracker and tracker-core need no release of their own for this.

| | Sidecar | Separate Tracker |
|---|---|---|
| started and stopped by | control panel, with owlcms | control panel |
| folder it runs in | `tracker/` | top folder |
| connection with owlcms | set up by the control panel | configured by the user |
| updated | with owlcms | on its own |

- The control panel installs Node when it is missing, as it does for Java.
- In the owlcms tab of the control panel, the box "Run the built-in tracker if present" prevents the start of the sidecar. It
  is meant for computers that cannot run both. The box is checked by default from owlcms 70 on. Each owlcms version can
  override the default.
- The Tracker tab, for a separate Tracker, is shown by default only when one is installed.
- The sidecar uses port 8096, or `CONTROLPANEL_BUILTIN_TRACKER_PORT` from the `env.properties` of the control panel. An
  address such as `/tracker` on the owlcms port is not used, because SvelteKit fixes the prefix during the build, and the
  sidecar would no longer be the released Tracker.
- owlcms has a connection for the sidecar only: `OWLCMS_TRACKER` and `OWLCMS_TRACKERKEY`, given by the control panel, with a
  new key at each launch. The other connections stay available for separate and remote trackers.
- The **Plug-ins** entry of the owlcms menu opens the home page of the sidecar. It is shown when owlcms was started with the
  sidecar. As long as there is no competition, that page is called "OWLCMS Plug-ins" (`TRACKER_BUILTIN=true`, given by the
  control panel). A separate or remote Tracker is called "OWLCMS Tracker".
- When the sidecar cannot start, owlcms starts without it, and the control panel gives the reason.
- A separate Tracker on the same computer needs another port. On the same port, only the sidecar is started.

### Updates and zips

- **Control panel, separate Tracker:** update and import copy `plugins/`, `settings/` and `local/`, each when it exists
  (`tracker/actions.go`), so that the same control panel works with older versions of Tracker. This version of the control
  panel must be available before the new Tracker. With an older one, the user's plugins stay in the folder of the old
  version.
- **Control panel, owlcms:** update and import copy `tracker/plugins` and `tracker/settings`, when they exist, as well as `database/` and `local/`
  (`owlcms/actions.go`). Each version is installed in its own folder, so nothing is replaced in place.
- **What is copied:** the instances always are; one with the same name in the new version is replaced as a whole. A plugin that is only in the old
  version is copied. When a plugin is in both and differs, the user chooses which one to keep, the new one by default.
- **Save as zip:** includes `tracker/plugins` and `tracker/settings`, and leaves out `tracker/cache` and `tracker/logs`. Today it takes the whole
  folder, including the database. A choice to leave out the competition data is needed before zips are given to others
  (*proposed*).
- Plugins run with all the rights of Tracker. A zip or a plugin is installed only from a trusted source.

## Cloud

The sidecar runs next to owlcms in the cloud. These points must be solved:

| Point | Situation |
|---|---|
| Node | the owlcms image has only Java |
| Port | only one is open; the sidecar needs a second port or host name |
| User's plugins | the `local` zip uploaded to owlcms is not for Tracker. Another way to send `tracker/plugins` and `tracker/settings` is needed |
| Restarts | the disk is lost. `tracker/plugins` and `tracker/settings` must be kept elsewhere: see [Persistent files on fly.io](../fly-volume/fly-volume.md). Losing `cache/` does no harm |
| Memory | the machine has 1 GB, and Java can take 75% of it. The memory used by Tracker has not been measured |
| PDFs | there is no Chrome |

OBS, replays and other plugins that reach equipment at the venue need a separate Tracker at the venue.

## Changes to existing plugins

| Plugin | Change |
|---|---|
| all | find their files relative to their own folder. `src/plugins/...` paths do not exist in an installation |
| OBS | two such paths: the template graphics in `stream-core/helpers.data.js`, and the templates in `stream-core/lib/scene-provisioner.js` |
| OBS | the graphics are in the `files/` of each instance |
| checkpoints | uses the common place for saved settings. Today it writes in `src/plugins/` |
| OBS | a scene template in the files of an instance wins over the standard one. Today the standard one wins |

## Trial

December 2026, in a scratch copy: a built Tracker without books or OBS, sample data, no connection to owlcms or OBS.

| Test | Result |
|---|---|
| books copied as source | ready in 0.2 s, no rebuild |
| start book | 30 pages on screen and in the PDF, as with the plugin compiled in and the same settings |
| page and helper edited | both changes used when the page was reloaded |
| error in a page | last good version used; message with file and line in the log |
| restart with the error still there | last good version used |
| compiled OBS core | ready in 0.04 s |
| extension with `config.js` and one graphic | its graphic shown on the LED wall page; the others come from the default design |

Shared browser files: 370 KB, or 840 KB with the compressed copies. The loader was about 170 lines.

The loader is now in `src/lib/server/plugin-loader.js`, and the shared browser files are made by `vite.runtime.config.js`. The
start book, the results book, the edits, the errors, a restart and the PDF were checked again with it, in a built tracker and in
development mode.

The results book was also shown from source, in English, French and Spanish, after one recorded live update.

Not tried: a full session with a real owlcms, a real OBS connection, memory use, Windows and Raspberry Pi.

## Order of the work

1. **Folders** (implemented). Fetched resources go to `cache/`. Templates and saved settings are read from `settings/`. The control panel
   copies `plugins/` and `settings/`.
   *Done when* a template and a setting survive an update, and deleting `cache/` loses nothing after owlcms reconnects.
2. **Loader** (implemented), with source plugins and errors on the home page.
   *Done when* the tests of the trial pass with both books in a released Tracker.
3. **Compiled plugins** (not started): the script, `plugin.json`, and the changes to OBS.
   *Done when* a compiled OBS and the extension of a meet run a session with a real OBS.
4. **Sidecar** in the owlcms zip, started and stopped by the control panel with owlcms (implemented).
   The dialog to choose the sections (not started).
   *Done when* a zip saved with books installs on another computer and prints.
5. **Cloud** (not started).

The folders are defined in `src/lib/server/folders.js`. The extensions that are still
in `extensions/` are also read, until they are all moved to `plugins/`.

## Open points

### Themes

1. **Upload and download of themes**, for a Tracker on another computer or in the cloud. They must ask for the control panel token, which Tracker
   [does not receive](../fly-volume/fly-volume.md#control-panel-token). Nothing is done before that.
2. **Import from owlcms.** An LLM does it. An action for it is not planned for now.
3. **Theme in Celebrations.** It could use the assets of a theme, as Stream Control does.
4. **Place of the theme buttons.** They are no longer only for the standard scoreboards, and need another place on the home page.

### Others

5. In the cloud, is a second port or host name possible for the sidecar? How its files are kept is in [Persistent files on fly.io](../fly-volume/fly-volume.md).
6. The points marked *proposed* above: the dialog for the sections, `plugin.json`, `reload: 'restart'`, and zips without the competition data.
