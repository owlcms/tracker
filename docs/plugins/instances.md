# Instances and Settings

The same plugin is often needed several times, each time set up differently. **Credentials**, the standard plugin that makes the accreditation badges,
is a good example. A federation has several competitions to prepare, and each has its own Excel templates, background picture and layout. All of them
can be set up in advance, and printed when their time comes.

Each of these is an **instance** of the plugin:

- The **plugin code** is what the author writes: `config.js`, `helpers.data.js`, `page.svelte`. There is one copy of it, used by all the instances.
- An **instance** is the plugin set up for one use. The user creates it and gives it a name. A plugin can have many instances.
- The **saved settings** of an instance are what the user chose and uploaded. They are in the **settings folder** of the instance, away from the plugin code,
  and nothing in it is shared with the other instances.
- Each instance has its own **page**, at its own address. The pages of several instances can be open at the same time.

| Plugin | Instance | Settings folder | Page |
|---|---|---|---|
| `credentials` | Junior Championships | `settings/credentials/junior-championships/` | `/credentials/junior-championships` |
| `credentials` | Senior Open | `settings/credentials/senior-open/` | `/credentials/senior-open` |
| `medal-count` | the only one | `settings/medal-count/default/` | `/medal-count` |

**An instance is not necessarily a competition.** It is any set of settings and files that you want to keep under a name, for example:

- different visual styles, such as a colorful badge and a plain one for black and white printers;
- the same badges in two languages, or on A4 and on Letter paper;
- for a video overlay, one look for each sponsor or for each video channel.

The author chooses between two kinds of plugins:

- **With `instances: true` in `config.js`**, such as `credentials`, the user creates as many instances as needed. There are none at first, unless
  [some come with the plugin](#instances-that-come-with-the-plugin). The plugin itself
  has no page and no settings: `/credentials` does not exist, only `/credentials/senior-open` does.
- **Without it**, such as `medal-count`, there is always exactly one instance. The user does not create it or name it, and does not see the word.
  Its settings folder is named `default`.

There is no other code to write for the instances. Tracker finds the instance from the address of the page, uses its settings, and gives it to
the functions of the plugin (see [`instance`](#the-instance-parameter)).

To see it work, open the **Documents** section, and click **+** twice on the **Credentials** card, with two names. Choose a different page layout for
each. There are now two pages, two layouts, and one plugin.

## Instances that come with the plugin

A plugin with `instances: true` can have some that are ready to use, listed in `standardInstances`. The standard scoreboards have one for each of their
themes:

```javascript
instances: true,
standardInstances: [
  { folder: 'default', name: 'Mobile-Responsive' },
  { folder: 'owlcms', name: 'OWLCMS', options: [{ key: 'theme', default: 'owlcms', hidden: true }] }
],
options: [
  { key: 'theme', label: 'Theme', type: 'select', options: ['responsive', 'owlcms'], default: 'responsive' }
]
```

| Key | |
|---|---|
| `folder` | the end of its address, as in `/rankings/owlcms`, and the name of its settings folder |
| `name` | its name in the list, in English |
| `options` | what is different for it in the options of the plugin. Here, its theme is not in the dialog. |

- They are first in the list, in this order. The user can change their settings and copy them, but not delete them, nor use their folder for another one.
- A copy starts with the same values.
- The address of the plugin is that of the first one: `/rankings` is `/rankings/default`, unless a [theme is selected for all the scoreboards](scoreboard-themes.md#make-a-theme), as **OWLCMS** is at the start. With `default` as its `folder`, a plugin that had no instances
  keeps its address and its saved settings.
- The settings folder is created when something is saved.
- The standard scoreboards also have one for each theme that the user makes, after these. See [Changing the theme of a scoreboard](scoreboard-themes.md).

## Sub-instances

An instance can be shown in several ways with the same settings. Each of them is a **sub-instance**. In the standard scoreboards, **an instance is a theme, and a sub-instance is a style**: No Grid, Grid, Public
or Transparent. The user sees the words *theme* and *style*.

| | Instance | Sub-instance |
|---|---|---|
| For a scoreboard, it is | a theme, such as OWLCMS | a style, such as Public |
| Settings and files | its own | those of the instance |
| Address | its own: `/rankings/owlcms` | parameters: `/rankings/owlcms?public=true` |
| Made by | the plugin or the user | the plugin |

The card has a second list, under that of the instances. A plugin declares the choices in `subInstances`, in the same way as an option that has a list:

```javascript
subInstances: {
  key: 'style',
  label: 'Style',
  options: ['nogrid', 'public'],
  choiceLabels: { nogrid: 'No Grid', public: 'Public' },
  default: 'nogrid',
  inAddress: { nogrid: {}, public: { public: 'true' } }
}
```

- `inAddress` has the parameters of each choice. The plugin gets them in its options, as for any parameter: `options.public` is `true`.
- `visibleWhen` can hide the list for some values of the options, as for an option.
- The choice is not saved in the settings. The browser remembers it, and it only changes the address that the card and the dialog open.
- A plugin without `instances: true` can have sub-instances too.

## Settings of each platform

The settings of an instance apply to all the platforms. When something must be different on each platform, such as a color or a camera, add
`perPlatform: true` to that option. This works with or without `instances: true`. In `config.js`:

```javascript
options: [
  { key: 'fontSize', label: 'Font Size', type: 'number', default: 50 },
  { key: 'backgroundColor', label: 'Background', type: 'color', default: '#000000', perPlatform: true }
]
```

The card then has two kinds of settings:

```
Clock
[⚙ Settings]                                            fontSize, for all the platforms

SELECT PLATFORM
[ Platform A                                ]  [⚙]      backgroundColor of platform A
[ Platform B                                ]  [⚙]      backgroundColor of platform B
```

With `instances: true`, the list of the instances, a cogwheel and **+** are in the place of the **Settings** button.

In the **Standard Scoreboards** section (`category: 'standard'`), the cards share their instances, which are the themes: **New Theme** makes one for all of them, and a card has no **+** once it has an instance.
**Copy As New**, in the settings, makes one for that card only. In the other sections, the instances of a card are its own.

- **An option is in one dialog only**: in that of the platforms if it is `perPlatform`, and in the shared one if not.
- **The page has nothing to do.** `options` has the values for the platform of the page.
- **Buttons of the plugin** (`modalActions`) are in the shared dialog, and receive no platform. If the plugin has `perPlatform` options, they are in the
  dialogs of the platforms instead, and receive the platform.
- **Uploads** are in the shared dialog: the files are the same for all the platforms.

In the settings folder, `config-override.json5` has the default of each option, and a section for each platform of OWLCMS with **only what is different there**:

```json
{
  "options": [
    { "key": "fontSize", "default": 50 },
    { "key": "backgroundColor", "default": "#000000", "perPlatform": true }
  ],
  "platforms": {
    "A": { "backgroundColor": "#1e3a8a" },
    "B": {}
  }
}
```

Here, platform B uses the defaults. In this file, `perPlatform` only shows which options can be in a section: it is `config.js` that decides.

The sections are not the list of the platforms, only what there was at the last save. A plugin gets the platforms from OWLCMS, with
`competitionHub.getAvailableFOPs()`. When a platform is removed from OWLCMS, its section stays if it has values, until the user clicks **Delete** in
[the dialog of that platform](../using/home-page.md#settings-of-a-platform).

Two instances never share a setting. If two of them need the same value, use **Copy As New**, or put the value in `default` in `config.js`.

## Where the files are

The **plugin code** and the **saved settings** are in two different places:

| | Plugin code | Saved settings |
|---|---|---|
| Folder | the folder of the plugin, such as `plugins/my-plugin/` | `settings/my-plugin/<instance>/` |
| Contains | `config.js`, `helpers.data.js`, `page.svelte`, and `template/` | the values that the user saved, and the files that the user uploaded |
| Written by | the author | Tracker, when the user saves or uploads |
| A new version of the plugin | replaces it | leaves them as they are |

Tracker reads the plugin code, and never writes in it. **Credentials** is a standard plugin, so its code is inside Tracker. A plugin of yours has the same layout,
in `plugins/`:

```
PLUGIN CODE

credentials/                         one copy, for all the instances
  config.js                          instances: true
  helpers.data.js
  page.svelte
  template/                          optional: the original files, copied to each new instance
    Athletes_A4.xlsx
    Coaches_A4.xlsx
    TOs_A4.xlsx
    background.svg

SAVED SETTINGS

settings/                            one folder for each instance
  credentials/
    junior-championships/            the settings folder of the instance Junior Championships
      config-override.json5          the saved values
      files/                         its own copy of the files, which the user can replace
        Athletes_A4.xlsx
        Coaches_A4.xlsx
        TOs_A4.xlsx
        background.svg
    senior-open/                     the same, for Senior Open
      config-override.json5
      files/
        ...
  medal-count/
    default/                         the settings folder of its only instance
      config-override.json5
```

The control panel always copies `settings/` when it updates Tracker or OWLCMS.

The settings folder is not created at the same time for the two kinds of plugins:

| | With `instances: true`, such as `credentials` | Without it, such as `medal-count` |
|---|---|---|
| Created | with the instance: by **+** on the card, by **Copy As New** in the settings, or [from code](#creating-an-instance-from-code) | by the first save or the first upload. If the plugin has a `template/`, when Tracker loads the plugin. |
| Starts with | **+**: the name, and the files of `template/`. **Copy As New**: the settings and the files of the original. | the files of `template/`, if there is one |
| Before that | there is no instance, so there is no page, and nowhere to save or upload | the page works, with the defaults of `config.js` |
| Buttons in the settings | **Save**, **Copy As New**, **Download**, **Delete** | **Save as Defaults** |

With `instances: true`, a folder that is copied into `settings/credentials/` by hand, or unpacked from a **Download**, is also an instance. Tracker finds it the
next time that a page is opened.

The files of `template/` are only copied when the settings folder is created. A new version of the template does not change the existing instances.

## Creating an instance from code

For a plugin with `instances: true`, `createInstance` does the same as the **+** button: it creates an instance, with its settings folder. It can be called from a page, or from
another program:

```javascript
async function trackerAction(plugin, action, values = {}) {
  const response = await fetch(`/api/plugin-action?${new URLSearchParams({ plugin, action })}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(values)
  });
  return response.json();
}

const result = await trackerAction('credentials', 'createInstance', { instanceName: 'Senior Open' });
// { success: true, instance: 'credentials/senior-open', message: '…' }

if (result.success) await trackerAction(result.instance, 'saveOptions', { pageLayout: 'Letter 1 per page (4x6 in)' });
```

From another program, put the address of Tracker before `/api`, such as `http://localhost:8096`.

`plugin` is the name of the plugin to create an instance, and the address of an instance for everything else:

| `action` | `plugin` | Values | |
|---|---|---|---|
| `createInstance` | `credentials` | `instanceName` | creates an instance, which starts with the files of `template/` |
| `copyInstance` | `credentials/senior-open` | `instanceName`, and the options to change | creates an instance with the same settings and files, under a new name |
| `saveOptions` | `credentials/senior-open` | the options to change | saves them for this instance; the others stay as they are |
| `downloadInstance` | `credentials/senior-open` | | returns a zip file, without the passwords |
| `deleteInstance` | `credentials/senior-open` | | deletes the instance: its settings folder, with everything in it. There is no confirmation. |

- The name of the settings folder is made from `instanceName`: lowercase, without accents, and with `-` instead of spaces and punctuation. Use the
  `instance` that is returned instead of making the address yourself.
- An existing instance is never replaced. If the name is already used, `success` is `false` and `message` says why.

A plugin without `instances: true` already has its only instance, so `createInstance` is refused. The settings folder of that instance is created by `saveOptions` with `medal-count` as the `plugin`,
or by the first upload. [`savePluginFile`](uploads.md#saving-a-file-from-the-code) also creates it. If the plugin writes files in some
other way, it must create the folder first:

```javascript
import { mkdirSync } from 'node:fs';

mkdirSync(instance.filesFolder, { recursive: true });
```

## The `instance` parameter

The code of a plugin is shared by all its instances (see the top of this page). When the pages
`/credentials/senior-open` and `/credentials/junior-championships` are both open, the same functions are called for both. The `instance` parameter tells them which
one the call is for, and where its settings folder is. Tracker finds it from the address of the request, and gives it to the functions of
`helpers.data.js`:

```javascript
export function getScoreboardData(fopName, options, { instance }) { … }
export function handleAction({ action, options, instance }) { … }
export function getAsset({ name, options, instance }) { … }
export function checkUpload({ key, fileName, content, instance }) { … }
```

| `instance` | For the page `/credentials/senior-open` |
|---|---|
| `name` | `Senior Open`, as the user typed it; empty for the only instance of a plugin such as `medal-count` |
| `address` | `credentials/senior-open`; for an only instance, the name of the plugin, such as `medal-count` |
| `folder` | the full path of its settings folder, `settings/credentials/senior-open`; for an only instance, `settings/medal-count/default`, which may not exist yet |
| `settingsFile` | the full path of its `config-override.json5`, which exists once something was saved. If the plugin writes in it, the options must also be [declared in `config.js`](config.md#settings-on-the-page-of-the-plugin). |
| `filesFolder` | the full path of its `files`, which may not exist yet |
| `filesUrl` | `/local/credentials/senior-open/files`: the address of the same folder, for the browser |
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

To save a file from the code of a plugin, use `savePluginFile`: see [uploads](uploads.md#saving-a-file-from-the-code).
