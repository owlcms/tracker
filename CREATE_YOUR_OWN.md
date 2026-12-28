# Create Your Own Plugin with AI Assistance

This guide shows you how to create custom plugins **using an AI coding agent** like GitHub Copilot. You don't need to be a programmer—just describe what you want, and the agent will generate the code.

Plugins are not limited to scoreboards. The same structure is used for every category under
`src/plugins/`: scoreboards, team displays, attempt boards, printable documents
(start books, results books), video overlays, OBS/LED wall sources, jury replays and
ceremonies. The examples below use scoreboards because they are the simplest starting point.

> **The Goal:** You describe your plugin in plain English, and the AI creates it for you. Then you iterate by describing changes until it's exactly what you need.

---

## Prerequisites

### 1. Install Node.js

Download and install Node.js (which includes npm) from: https://nodejs.org/

Choose the **LTS (Long Term Support)** version. This installs both Node.js and npm (the package manager).

Verify installation by opening a terminal and running:
```bash
node --version
npm --version
```

### 2. Install Visual Studio Code

Download and install VS Code from: https://code.visualstudio.com/

### 3. Get GitHub Copilot

1. Sign up for GitHub Copilot at: https://github.com/features/copilot
2. Install the **GitHub Copilot** extension in VS Code
3. Install the **GitHub Copilot Chat** extension for agent mode

### 4. Install Git (and a bash shell)

All commands and utility scripts in this project are written for **bash**, so you need a
bash shell on every platform.

- **Windows:** install [Git for Windows](https://git-scm.com/download/win). This provides
  both `git` and **Git Bash**, the shell used throughout this guide.
  GitHub Desktop is *not* a substitute — its bundled Git is internal to the app and does
  not give you a usable shell.
- **macOS:** `git` comes with the Xcode Command Line Tools (`xcode-select --install`);
  the built-in Terminal already runs a bash-compatible shell.
- **Linux:** install `git` with your package manager.

Verify:
```bash
git --version
```

### 5. Clone This Repository

```bash
git clone https://github.com/owlcms/owlcms-tracker.git
cd owlcms-tracker
npm install
```

To keep your plugins in an independent repository checked out under `src/plugins/custom/`, follow [Keeping Your Plugin Repository Independent Of Tracker](docs/INDEPENDENT_PLUGIN_REPO.md) before continuing.

### 6. Open in VS Code

```bash
code .
```

---

## Running Tracker for Development

### Method 1: VS Code Launch Menu

1. Open the project in VS Code
2. Go to **Run and Debug** (Ctrl+Shift+D / Cmd+Shift+D) or click the play icon in the sidebar
3. Select one of the configurations from the dropdown:
   - **"OWLCMS Tracker - Production Mode"** - Normal operation
   - **"OWLCMS Tracker - Learning Mode"** - Captures all incoming messages to `samples/` directory (see [Learning Mode](#learning-mode) below)
4. Click the green play button at the top
5. The integrated terminal will open automatically

### Method 2: Command Line

```bash
# Normal mode (port 8096)
npm run dev

# Learning mode - captures all OWLCMS messages to samples/ directory
npm run dev:learning
```

The app will be available at **http://localhost:8096**

---

## Learning Mode

Learning mode is useful when developing custom code. It captures every WebSocket message from OWLCMS so you can understand the data structure and build your scoreboard logic accordingly.
You can also tell your Copilot agent to go look at the `sample` folder for the actual data received.

**Enable Learning Mode:**
- VS Code: Use "OWLCMS Tracker - Learning Mode" launch configuration
- Command Line: `npm run dev:learning` 
- Environment Variable: `LEARNING_MODE=true`

**What it captures:**
- Every WebSocket message from OWLCMS with ISO8601 timestamp
- Message type and parsed payload fields
- Message size and content
- Saves to `samples/message-[timestamp].json`

**When to use it:**
- Understanding what data OWLCMS sends during competition events
- Debugging custom scoreboard data processing
- Learning the data structures for building new plugins

---

## Configure OWLCMS to call Tracker

### Method 1

Use the control panel - see [Using Tracker](https://jflamy.github.io/owlcms4/#/Tracker)

### Method 2
Before creating scoreboards, configure OWLCMS to send data:

In OWLCMS, navigate to:
**Prepare Competition → Language and System Settings → Connections → URL for Video Data**

Set the URL to:
```
ws://localhost:8096/ws
```

That's it! OWLCMS will now send competition data to the tracker.

---

## Using Agent Mode

### Open Copilot Chat in Agent Mode

1. Press `Ctrl+Shift+I` (or `Cmd+Shift+I` on Mac) to open Copilot Chat
2. Click the **Agent** button (or type `@workspace` to give the agent context)
3. The agent can now read your project files and create new ones

### Key Agent Capabilities

- ✅ **Read existing plugins** to understand the patterns
- ✅ **Create new files** in the correct locations
- ✅ **Modify code** based on your descriptions
- ✅ **Understand the architecture** from documentation

---

## Example 1: Copy an Existing Scoreboard

The easiest way to create a new scoreboard is to start from an existing one.

### Step 1: Ask the Agent to Copy a Plugin

**Your prompt:**

> Create a copy of the team-scoreboard plugin called "qpoints-scoreboard". Keep all the same functionality for now—I'll modify it next.

**What the agent does:**
1. Reads `src/plugins/team-scoreboard/` to understand the structure
2. Creates `src/plugins/qpoints-scoreboard/` with copies of:
   - `config.js` - Plugin metadata and options
   - `helpers.data.js` - Server-side data processing
   - `page.svelte` - Display component
   - `README.md` - Documentation

### Step 2: Verify the Copy Works

```bash
npm run dev
```

Open: `http://localhost:8096/qpoints-scoreboard?fop=A`

You should see the same display as the team scoreboard.

---

## Example 3: Create a Completely New Scoreboard

You can also describe a scoreboard from scratch.

### Step 1: Describe What You Want

**Your prompt:**

> Create a new scoreboard plugin called "top-lifters" that shows:
> 
> 1. The top 5 athletes by total, regardless of category
> 2. Each athlete row shows: rank, name, team, category, total, and Sinclair
> 3. Highlight the current lifter if they're in the top 5
> 4. Use a dark theme with gold/silver/bronze colors for top 3
> 5. Add a URL parameter `limit` to control how many athletes to show (default 5)
> 
> Look at the existing lifting-order plugin for styling patterns.
>
> **Note:** delegation examples (using `delegateTo` / `createHelpers`) live in `src/plugins/teams/team-scoreboard/` — currently **only** `teams/team-scoreboard` can be extended. The credentials have a copy of their settings for each competition instead (see [Where the files of a plugin are](#where-the-files-of-a-plugin-are)). Other scoreboards (including `lifting-order`) are display-focused and do not provide `delegateTo`-style extension points.
>
**What the agent creates:**
1. `src/plugins/top-lifters/config.js` - With the `limit` option
2. `src/plugins/top-lifters/helpers.data.js` - Sorting and filtering logic
3. `src/plugins/top-lifters/page.svelte` - Display with styling

### Step 2: Test It

```bash
npm run dev
```

Open: `http://localhost:8096/top-lifters?fop=A&limit=10`

### Step 3: Iterate

**More prompts to refine:**

> "Add a transition animation when the ranking changes"

> "Show a small flag icon next to each team name"

> "Make the current lifter row pulse with a subtle glow"

> "Add a header showing the competition name and current session"

---

## Tips for Effective Agent Prompts


### Point to Existing Patterns

**Good:**
> Create a timer display

**Better:**
> Create a timer display using the same pattern as in the lifting-order plugin.

### Show Examples

**Good:**
> Format attempts like this: good lifts show the weight (e.g., "120"), failed lifts show the weight in parentheses (e.g., "(120)"), and pending attempts show just the requested weight.

**Better:**
> Paste a screenshot of a mockup or a screenshot of an existing scoreboard highlighting where you want the change.

---

## Understanding the Plugin Structure

When asking the agent to create or modify plugins, it helps to understand what each file does:

### `config.js` - Plugin Metadata

```javascript
export default {
  name: 'My Scoreboard',           // Display name
  description: 'What it does',     // Shown on the card of the home page
  options: [                       // URL parameters
    {
      key: 'limit',                // ?limit=10
      label: 'Show Top',
      type: 'number',
      default: 10
    }
  ]
};
```

To show an option only for certain selections, add a condition such as
`visibleWhen: { design: 'angled' }` to that option. All listed option keys
must match their specified values exactly. The dialog updates immediately when
a value changes and retains hidden values, including when opening a display or
saving defaults.

Select options can use `refreshAction` to obtain choices from a plugin action.
The action returns `optionChoices: { optionKey: [{ value, label }] }`.
The `actions` of a select are buttons next to it. An entry can ask for a text
with `prompt: { key, question, default }`: the answer is given to the action as the option `key`, and the
default `'competitionName'` stands for the name of the competition. To let the user upload a file, see
[Letting the user upload files](#letting-the-user-upload-files); the rest of this section is for the plugins that handle the file
themselves. An `actions` entry can set `upload: true`, `accept` (a browser
file-picker filter), and `maxFileBytes` (the maximum file size in bytes).
The server-side action receives `fileName` and base64 `fileContent` and must
independently validate the file, size, destination, and permissions.

An option with `type: 'ordered-list'` uses the same `refreshAction` and
`actions` as a select, but lets users add, remove, and reorder any number of
entries, including duplicates. Its value is a JSON-encoded array of nonempty
strings, such as `["intro.mp4","sponsor.mp4"]`; use `'[]'` for the default.
An upload action can append a file by returning the updated encoded list in
`optionValues`. Values and choices remain strings, so filenames containing
commas are supported.

An upload action may set `confirmOverwrite: true`. On an initial request it
receives `overwrite: false`; if it returns `{ success: false, error:
'file_exists' }`, Tracker asks for confirmation and retries the same file with
`overwrite: true` only when confirmed. The plugin decides whether a conflict
exists and must refuse unconfirmed overwrites. A successful action may return
`optionValues` with declared option keys to update the current dialog, and
`optionChoices` to refresh select choices. These updates do not save defaults;
the user must choose **Save as Defaults** separately.

#### Where the files of a plugin are

A plugin is only read by Tracker. What the user saves and uploads goes elsewhere, in `settings/`. For example, with two plugins:

```
plugins/                             written by the author, never changed by Tracker
  automedals/
    config.js
  vMix/
    config.js
    helpers.data.js
    page.svelte
    template/                        optional: the files that a new instance starts with
      background.png
settings/                            written by Tracker, never by the author
  automedals/
    default/
      config-override.json5          the saved settings
  vMix/
    vwf1-meet/
      config-override.json5
      files/                         the uploaded files
        background.png
    vwf2-meet/
      config-override.json5
      files/
        background.png
```

A new version of a plugin replaces its folder in `plugins/`. The control panel always copies `settings/` when it updates Tracker or OWLCMS.

- `automedals` has a single instance. The user sees its options and **Save as Defaults**, and the page is at `/automedals`.
- `vMix` has `instances: true` in its `config.js`. Its card has a **New** button that asks for a name, any name that the user
  wants, such as `VWF1 Meet`. Each instance has its own settings and files, and its own page: `/vMix/vwf1-meet`. The options
  have **Save**, **Copy As New**, **Download** and **Delete**. There is nothing else to write for this.

The plugins that are built in Tracker, such as `credentials` or `medal-count`, work the same way.

#### Letting the user upload files

Give `upload` to an option of type `select` or `ordered-list`. This is all there is to write, in `plugins/vMix/config.js`:

```javascript
export default {
  name: 'vMix Titles',
  instances: true,
  options: [
    { key: 'logo', label: 'Logo', type: 'select', default: '', options: [''], upload: { accept: '.svg,.png', maxFileBytes: 5_000_000 } },
    { key: 'background', label: 'Background', type: 'select', default: '', options: [''], upload: { accept: '.png,.jpg', saveAs: 'background' } }
  ]
};
```

| `upload` | |
|---|---|
| `accept` | the types that can be uploaded: a list of file name endings |
| `maxFileBytes` | the largest size; 50 MB when it is not given |
| `saveAs` | the name to give to the file, without its type. The file replaces the previous one, whatever its type: there is only one background. Without `saveAs`, the file keeps its name. |

The options dialog has an **Upload** button, and the uploaded files are the choices, after those in `options` (`''` is shown as None). Tracker
checks the type and the size, asks before it replaces a file, saves the file, and selects it.

The value of the option is the name of the file. In `page.svelte`, `fileUrl` gives its address:

```svelte
<script>
  import { fileUrl } from '$lib/plugin-upload.js';
  export let options;
  export let scoreboardType;
</script>

{#if options.logo}<img src={fileUrl(scoreboardType, options.logo)} alt="" />{/if}
```

For the page `/vMix/vwf1-meet`, that is `/local/vMix/vwf1-meet/files/<name>`. Anyone who can open Tracker can read the uploaded files.

The page can have an upload button of its own. `uploadFile` does the same as the button of the dialog, with the rules of the
option named by `key`:

```svelte
<script>
  import { uploadFile } from '$lib/plugin-upload.js';
  export let config;
  export let scoreboardType;
  let url = '';
  let message = '';

  async function upload() {
    const result = await uploadFile({ scoreboardType, config, key: 'logo' });
    if (!result) return; // the user cancelled
    message = result.message;
    if (result.success) url = result.url;
  }
</script>

<button on:click={upload}>Upload a logo</button> {message}
```

It returns `{ success, message, fileName, url }`. It does not change the saved value of the option.

To refuse a file for what is in it, export `checkUpload` from `helpers.data.js`. It returns the message for the user, or nothing when the file is
good. Tracker calls it before it saves the file:

```javascript
export function checkUpload({ key, fileName, content, instance }) {
  if (key === 'logo' && fileName.endsWith('.svg') && !content.includes('viewBox')) return `${fileName} has no viewBox.`;
}
```

#### Translating a plugin

Write everything in English in the plugin. The translations are in a file named `translations.xlsx`, delivered with the plugin. Tracker reads it
when it loads the plugin, and uses its texts before those of OWLCMS. A text without a translation is shown in English.

```
plugins/
  vMix/
    config.js
    helpers.data.js
    page.svelte
    texts.js               the English of the page and of the messages
    translations.xlsx      the translations
  books/
    translations.xlsx      used by all the plugins in books/
    iwf-results/
    iwf-startbook/
```

The first sheet has the keys in the first column, and a column for each language: `en`, `fr`, `fr_CA`... A column such as `fr_CA` needs only
the texts that are different from `fr`. Arabic (`ar`) and Hebrew (`he`) are not used: the pages of Tracker are not written from right to left, and
show English for these two languages: the command puts the English in their columns. The translations are only used by the plugins of that folder. If a plugin in `books/` also has
a `translations.xlsx`, its own texts are used first.

To create the file, or to add the new texts to it:

```bash
npm run translations -- plugins/vMix
```

This writes the keys and the English. The other columns are for you to fill in. Nothing is removed from the file: the command lists the keys that
are no longer used, and those whose English has changed.

**The card and the options dialog.** There is nothing to write in the code: the command finds the texts in `config.js`. When the
choices of a select are words, give them labels. Only the labels are translated; `options` has the values that are saved and used by the code:

```javascript
{ key: 'side', label: 'Side', type: 'select', default: 'left', options: ['left', 'right'], choiceLabels: { left: 'Left', right: 'Right' } }
```

**The page.** Put its texts in `texts.js`, with keys that start with the name of the plugin. `{0}` and `{1}` stand for values:

```javascript
export const TEXTS = {
  'vMix.Connected': 'Connected',
  'vMix.TitlesSent': '{0} titles sent to {1}'
};
```

Export them from `helpers.data.js`, and Tracker gives the page its translated texts:

```javascript
export { TEXTS } from './texts.js';
```

```svelte
<script>
  import { pageTranslator } from '$lib/page-texts.js';
  import { TEXTS } from './texts.js';
  export let data;
  let texts = data.texts;
  $: texts = data.texts ?? texts; // the updates that follow do not have them
  $: t = pageTranslator('vMix.', TEXTS, texts);
</script>

{t('Connected')} {t('TitlesSent', 3, 'vMix')}
```

A page is in the language of its `language` option, or of `?lang=` in its address. To translate in `helpers.data.js` instead, use
`pageTexts(TEXTS, options.lang || options.language, instance)`, from `$lib/server/plugin-texts.js`. It returns the texts by key.

**The messages of `handleAction` and `checkUpload`.** Return them in English. Tracker finds the translation from the English when the key,
in `texts.js`, starts with `Tracker.Message.`:

```javascript
'Tracker.Message.vMix.noViewBox': '{0} has no viewBox.'
```

`error` is a code for the page, such as `file_exists`. It is never translated.

`plugins/OBS` and `plugins/books` are examples.

#### `instance`: where everything is

Two pages can be open at the same time for two instances, such as `/credentials/vwf1-meet` and `/credentials/vwf2-meet`. Tracker finds the
instance from the address of each request, and gives it to the functions of `helpers.data.js`:

```javascript
export function getScoreboardData(fopName, options, { instance }) { … }
export function handleAction({ action, options, instance }) { … }
export function getAsset({ name, options, instance }) { … }
export function checkUpload({ key, fileName, content, instance }) { … }
```

| `instance` | For the page `/credentials/vwf1-meet` |
|---|---|
| `name` | `VWF1 Meet`, as the user typed it; empty for a plugin that has a single instance |
| `address` | `credentials/vwf1-meet`; for a single instance, the name of the plugin, such as `automedals` |
| `folder` | the full path of `settings/credentials/vwf1-meet` |
| `settingsFile` | the full path of its `config-override.json5`, which exists once something was saved |
| `filesFolder` | the full path of its `files` |
| `filesUrl` | `/local/credentials/vwf1-meet/files`: the address of the same folder, for the browser |
| `pluginFolder` | the full path of the plugin in `plugins/`, only to read from it; empty for a plugin that is built in Tracker |
| `originalConfig` | `config.js`, as it was written |
| `config` | the same with the saved settings |
| `translations` | the texts of `translations.xlsx`, given to `pageTexts`; absent when the plugin has no such file |

Most plugins need only `options`, which already has the saved settings and what is in the address of the page.

- Pass `instance` to your own functions that need it. Do not keep it, or anything read from its folders, in a variable at the top of a file:
  that variable is the same for all the instances.
- To prepare something once for each instance, export `createHelpers` instead of the functions. Tracker calls it once for each instance, and
  again when its settings are saved:

  ```javascript
  export function createHelpers(_, { instance }) {
    const titles = readTitles(instance.filesFolder);
    return { getScoreboardData: (fopName, options) => ({ titles }) };
  }
  ```

- `instance` stays on the server: it has passwords, and folders of this computer. Do not return it to the page. The page receives `scoreboardType`, which is
  the address, `config` and `options`.

To save a file that the plugin makes itself, with the same checks as an upload:

```javascript
import { savePluginFile } from '$lib/server/plugin-files.js';

const result = savePluginFile({ instance, fileName: 'titles.json', content: Buffer.from(text), accept: '.json', overwrite: true });
```

It returns `{ success, message, fileName }`. Without `overwrite: true`, a file that exists is not replaced, and `error` is `file_exists`.

### `helpers.data.js` - Server-Side Processing

This is where all data manipulation happens:
- Fetches data from the Competition Hub
- Sorts, filters, and groups athletes
- Computes scores and rankings
- Returns processed data for display

**Key principle:** All calculations happen here, not in the browser.

### `page.svelte` - Display Component

This only displays pre-processed data:
- Maps data to HTML elements
- Applies CSS styling
- Handles timer countdown (client-side)
- Shows/hides elements based on flags

**Key principle:** No data manipulation—just display.

---

## Key Documentation for Agents

Point the agent to these files for context:

| Document | What It Contains |
|----------|------------------|
| `docs/SCOREBOARD_ARCHITECTURE.md` | Complete system architecture, data flow, caching, display fields |
| `WEBSOCKET_MESSAGE_SPEC.md` (in `@owlcms/tracker-core`) | Message formats from OWLCMS |
| `src/plugins/team-scoreboard/` | Complex example with team grouping |
| `src/plugins/lifting-order/` | Standard scoreboard pattern |
| `src/lib/timer-logic.js` | Reusable timer countdown logic |

---

## Testing Your Scoreboard

### Start the Development Server

```bash
npm run dev
```

### View Your Scoreboard

```
http://localhost:8096/{plugin-name}?fop=A
```

Replace `{plugin-name}` with your plugin folder name.

---

## Troubleshooting

### "Scoreboard type not found"

**Cause:** Plugin folder name doesn't match URL

**Fix:** 
- Folder: `src/plugins/my-scoreboard/`
- URL: `http://localhost:8096/my-scoreboard?fop=A`
- Restart the dev server after creating new plugins

### "No competition data"

**Cause:** No data from OWLCMS yet

**Fix:**
1. Check OWLCMS URL configuration (see Prerequisites)
2. Start OWLCMS, go to the Announcer screen, use the Reload Session button.

### Styling Doesn't Look Right

**Cause:** CSS conflicts or missing styles

**Fix:**

> Look at the CSS in `src/plugins/lifting-order/page.svelte` and use similar patterns. The scoreboard uses a dark theme with CSS custom properties.

---

## Real-World Example: QPoints Team Scoreboard

Here's a complete conversation flow for creating a QPoints-based team scoreboard:

### Prompt 1: Initial Request

> I want to create a team scoreboard that uses QPoints instead of Sinclair for scoring. QPoints rewards lighter athletes more than Sinclair does.
>
> Start by copying the team-scoreboard plugin to a new plugin called "qpoints-teams".

### Prompt 2: Add QPoints Calculation

> Add a QPoints calculation to the helpers.data.js file.
> 
> QPoints was developed by Dr. Marianne Huebner at Michigan State University.
> The official definition and coefficient tables are at: https://msu.edu/~huebner/qpoints/
> 
> Fetch the page and extract the coefficient tables for men and women.
> The formula is: QPoints = Total × Coefficient(bodyweight, gender)
> Use linear interpolation for bodyweights between table values.

### Prompt 3: Update Sorting

> Now update the team scoring to:
> 1. Calculate QPoints for each athlete
> 2. Sum the top 4 QPoints scores for each team
> 3. Sort teams by total QPoints descending
> 4. Show individual QPoints next to each athlete's total

### Prompt 4: Refine Display

> Update the display to:
> 1. Show "QPoints" in the column header instead of "Score"
> 2. Format QPoints to 3 decimal places
> 3. Highlight athletes whose QPoints contribute to the team score

### Prompt 5: Add Documentation

> Add a README.md to the plugin explaining:
> 1. What QPoints is and why it's used
> 2. The coefficient table
> 3. How team scores are calculated
> 4. Available URL parameters

---

## Summary

**The AI-Assisted Workflow:**

1. **Copy** an existing plugin as a starting point
2. **Describe** the changes you want in plain English
3. **Point** the agent at relevant documentation
4. **Test** the result in your browser
5. **Iterate** with more prompts until it's perfect

**Key Principles:**

- Be specific about what you want
- Reference existing plugins as patterns
- Point to documentation for complex features
- Test frequently and describe what's wrong
- The agent can read your entire project—use that!

**No Programming Required:**

You don't need to understand JavaScript, Svelte, or any of the underlying technology. Just describe what you want to see on screen, and let the agent figure out how to build it.
