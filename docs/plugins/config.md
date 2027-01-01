# The Folder of a Plugin, and `config.js`

## The folder

```
plugins/
  my-overlay/
    config.js              required: what the plugin is, and its options
    helpers.data.js        prepares the data, on the server
    page.svelte            shows the data, in the browser
    page-export.svelte     optional: another page (see pages, below)
    template/              optional: the files that a new instance starts with
    texts.js               optional: the English texts, to translate them
    translations.xlsx      optional: the translations
    tests/                 optional: ignored by Tracker
```

- **The folder that has `config.js` gives its name to the plugin**, and its address: `/my-overlay`. Use letters, digits and `-`, without a dot.
- Plugins can be grouped: `plugins/our-club/my-overlay/` is also at `/my-overlay`. The name must therefore be different from that of all the other plugins. The second
  one is refused, with a message on the home page.
- The files can import others from the same top folder, such as `../lib/colors.js` in `plugins/our-club/`.
- This folder is the **plugin code**. Tracker reads it, and never writes in it. The **saved settings**, what the user saves and uploads, are elsewhere, in `settings/`:
  see [Instances and settings](instances.md#where-the-files-are).

## `helpers.data.js`

| It can export | To |
|---|---|
| `getScoreboardData(fopName, options, { instance })` | return the `data` of the page |
| `handleAction({ action, options, instance })` | do what a button asks, and return `{ success, message }` |
| `getAsset({ name, options, instance })` | give a file, such as a picture that it makes: `{ content, contentType }`, at `/api/plugin-asset?plugin=my-overlay&name=…` |
| `checkUpload({ key, fileName, content, instance })` | refuse an uploaded file for what is in it (see [uploads](uploads.md)) |
| `copiedFiles({ options, files })` | change the files that **Copy As New** gives to the copy of an instance: a list of `{ name, content }` |
| `createHelpers(_, { instance })` | return these functions, prepared once for each instance (see [instances](instances.md#the-instance-parameter)) |
| `TEXTS` | have the texts of the page translated (see [translations](translations.md)) |

Only `getScoreboardData` is needed. `page.svelte` receives `data`, `options`, `config` and `scoreboardType`, which is the address of the page.

## `config.js`

```javascript
export default {
  name: 'My Overlay',
  description: 'What it does, in one sentence.',
  category: 'video',
  fopRequired: true,
  options: [
    { key: 'limit', label: 'Show Top', type: 'number', min: 1, max: 20, default: 5 }
  ]
};
```

| Key | |
|---|---|
| `name`, `description` | the texts of the card on the home page, in English |
| `category` | the section of the home page: `standard`, `team`, `attempt-information`, `documents`, `video`, `jury`, `checkpoints`, or a name of your own, which adds a section. `standard` when it is absent. A separate Tracker does not show `jury` and `checkpoints`. |
| `order` | the position in the section, from the smallest number |
| `fopRequired` | `false` when the page is not for a platform. See [With or without a platform](architecture.md#with-or-without-a-platform). |
| `instances` | `true` to let the user create several instances, each with its own settings. See [Instances and settings folders](instances.md). |
| `standardInstances` | with `instances: true`, the instances that come with the plugin. See [Instances that come with the plugin](instances.md#instances-that-come-with-the-plugin). |
| `options` | what the user can choose: see below |
| `requires` | the files that OWLCMS must send first: `flags_zip`, `logos_zip`, `pictures_zip`, `gamx_zip`. For example `requires: ['flags_zip']` to show flags. |
| `refreshOnDecision` | `true` to call `getScoreboardData` also when the clock or the decision changes. See [Clocks and decisions](architecture.md#clocks-and-decisions). |
| `pages` | other pages, such as `[{ key: 'export', name: 'Export', component: 'page-export.svelte' }]`, which is at `/my-overlay/export`. The name of the file must start with `page`. |
| `delegateTo` | the plugin that this one extends: see below |

## Options

Each option is a field of the dialog that the **Settings** button opens. Its value is in `options`, under its `key`, in `helpers.data.js` and in the page. It comes from the first of these that has one:

1. the address: `/my-overlay?fop=A&limit=10`. In an address, the `#` of a color is written `%23`: `backgroundColor=%231e3a8a`;
2. what the user saved, in the settings folder of the instance;
3. `default`, in `config.js`.

| `type` | Field | Value |
|---|---|---|
| `text` | text | text |
| `number` | number, with `min`, `max` and `step` (`step: 0.05` for decimals). With `optional: true`, the user can empty the field | number |
| `boolean` | checkbox | `true` or `false` |
| `color` | color picker | `'#1e3a8a'` |
| `select` | list; the choices are in `options` | the choice |
| `multiselect` | checkboxes; the choices are in `options` | the choices, separated by commas: `'M,F'` |
| `ordered-list` | list whose entries can be added, removed and moved | text, a JSON list: `'["a.mp4","b.mp4"]'`. Use `'[]'` for an empty default. |
| `password` | hidden text; it is encrypted when it is saved | text |

| Other keys | |
|---|---|
| `label`, `description` | the name of the field, and the help under it |
| `choiceLabels` | what is shown for the choices of a select: `{ left: 'Left', right: 'Right' }` |
| `options: 'dynamic:locales'` | for a select: the languages of OWLCMS. Name this option `language`. |
| `visibleWhen` | shows the option only for some values of the others: `visibleWhen: { design: 'angled' }`. All of them must match. Several values can be given for one: `{ design: ['angled', 'flat'] }`. A hidden option keeps its value. |
| `hidden` | `true` for an option that is not in the dialog, because the plugin has it on its own page. See [below](#settings-on-the-page-of-the-plugin). |
| `disabledBy` | the key of a checkbox: the option is disabled when it is not checked |
| `group`, `groupLabel` | puts the options that have the same `group` in a tab of their own |
| `perPlatform` | `true` to save a value for each platform. Each platform then has a cogwheel of its own on the card. See [Settings of each platform](instances.md#settings-of-each-platform). |
| `upload` | lets the user upload the file to choose: see [uploads](uploads.md) |

### Settings on the page of the plugin

A plugin can have its settings on its own page instead of in the dialog. **Declare them in `options` all the same**, with `hidden: true`:

```javascript
options: [
  { key: 'mySettings', type: 'text', hidden: true, default: '{}' }
]
```

`config.js` says which options exist, and `config-override.json5`, in the settings folder, only has their saved values. When Tracker starts, it looks for
the saved value of each option of `config.js`. **A saved value that is not declared in `config.js` is ignored**, and is removed from the file by the next save.
If the plugin writes the file itself, everything works until Tracker is restarted, and the settings then seem to be lost.

- To save from the page, call the `saveOptions` action: see [Creating an instance from code](instances.md#creating-an-instance-from-code). It is refused
  when `config.js` has `persistOptions: false`.
- A value can be a text with JSON in it, as in this example. The plugin reads it with `JSON.parse`.
- When all the options are hidden, the dialog says that the settings are managed by the plugin itself. With `instances: true`, it still has **Copy As New**,
  **Download** and **Delete**.

## Changing or extending a plugin

A folder with only a `config.js` can use the code of another plugin.

| To | Do this |
|---|---|
| change the name or the options of a standard plugin | give the folder the name of that plugin, such as `plugins/medal-count/config.js`. Put only what is different. |
| replace a standard plugin | give the folder the name of that plugin, with your own `helpers.data.js` and `page.svelte` |
| add a variant, with its own card and address | use another name, and `delegateTo: 'teams/team-scoreboard'` in `config.js` |

Not every plugin can be extended with `delegateTo`: it must export `createHelpers`. Of the standard plugins, this is the case of `teams/team-scoreboard`. See
[Extending a plugin](extensions.md).
