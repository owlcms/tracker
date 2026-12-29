# Translating a Plugin

Write everything in English in the plugin. The translations are in a file named `translations.xlsx`, delivered with the plugin. Tracker reads it
when it loads the plugin, and uses its texts before those of OWLCMS. A text without a translation is shown in English.

```
plugins/
  my-plugin/
    config.js
    helpers.data.js
    page.svelte
    texts.js               only if the page or its messages have words: their English
    translations.xlsx      the translations
  our-club/
    translations.xlsx      used by all the plugins in our-club/
    overlay/
      config.js
      helpers.data.js
      page.svelte
      texts.js             the words of overlay
    ranking/
      config.js
      helpers.data.js
      page.svelte
      texts.js             the words of ranking
      translations.xlsx    only what ranking says differently
```

**A plugin does not refer to its translation file: there is nothing to write.** Tracker looks for `translations.xlsx` in the folder of the plugin, then in
the folders above it, up to `plugins/`. Plugins outside `our-club/` do not see its file. A file
placed directly in `plugins/` is not used.

**The files are combined, and the closer value wins.** Here `overlay` has no file of its own, and `ranking` has one:

```
our-club/translations.xlsx              key        en      fr
                                        ...Team    Team    Équipe
                                        ...Rank    Rank    Rang

our-club/ranking/translations.xlsx      ...Rank    Rank    Classement
```

| In French | `...Team` | `...Rank` |
|---|---|---|
| `overlay` shows | Équipe, from `our-club/` | Rang, from `our-club/` |
| `ranking` shows | Équipe, from `our-club/` | **Classement**, from its own file |

This is done for each language separately: an empty `fr` cell in the file of `ranking` also takes the French of `our-club/`.

The first sheet has the keys in the first column, and a column for each language: `en`, `fr`, `fr_CA`... A column such as `fr_CA` needs only
the texts that are different from `fr`. Arabic (`ar`) and Hebrew (`he`) are not used: the pages of Tracker are not written from right to left, and
show English for these two languages: the command puts the English in their columns.

To create the file, or to add the new texts to it:

```bash
npm run translations -- plugins/my-plugin
```

This needs the [sources of Tracker](setup.md#with-the-sources-of-tracker): an installed Tracker does not have the command. It reads `config.js` and
`texts.js`, and writes the keys and the English. It does not create `texts.js`, and it does not translate: the other columns are for you to fill in.
Nothing is removed from the file: the command lists the keys that are no longer used, and those whose English has changed.

## The card and the options dialog

There is nothing to write in the code: the command finds the texts in `config.js`. When the
choices of a select are words, give them labels. Only the labels are translated; `options` has the values that are saved and used by the code:

```javascript
{ key: 'side', label: 'Side', type: 'select', default: 'left', options: ['left', 'right'], choiceLabels: { left: 'Left', right: 'Right' } }
```

## The page

The command does not look for words in `page.svelte`. Put them in `texts.js`, with keys that start with the name of the plugin. `{0}` and `{1}` stand for values:

```javascript
export const TEXTS = {
  'my-plugin.Connected': 'Connected',
  'my-plugin.Lifts': '{0} lifts for {1}'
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
  $: t = pageTranslator('my-plugin.', TEXTS, texts);
</script>

{t('Connected')} {t('Lifts', 3, 'FIN')}
```

A page is in the language of its `language` option, or of `?lang=` in its address. To translate in `helpers.data.js` instead, use
`pageTexts(TEXTS, options.lang || options.language, instance)`, from `$lib/server/plugin-texts.js`. It returns the texts by key.

## The messages of `handleAction` and `checkUpload`

These two functions answer with a sentence that the user sees. To have it translated, you do not change the code: it keeps returning English.

The example is the [check of an uploaded template](uploads.md#refusing-a-file-for-what-is-in-it), as Claude would write it for a plugin that makes badges from an
Excel template.

```javascript
// helpers.data.js
export function checkUpload({ fileName, content }) {
  try {
    buildLayout(content); // the function of the plugin that reads the template
  } catch (error) {
    return `${fileName} is not a usable template: ${error.message}`;
  }
}
```

Write the same sentence in `texts.js`, with `{0}`, `{1}`... where the values go. The key must start with `Tracker.Message.`:

```javascript
// texts.js
export const TEXTS = {
  'Tracker.Message.my-plugin.badTemplate': '{0} is not a usable template: {1}'
};
```

`npm run translations` adds it to `translations.xlsx`, where you give the other languages:

| key | en | fr |
|---|---|---|
| `Tracker.Message.my-plugin.badTemplate` | `{0} is not a usable template: {1}` | `{0} n'est pas un modèle utilisable : {1}` |

When the function answers `athletes.xlsx is not a usable template: …`, Tracker sees that the sentence matches `{0} is not a usable template: {1}`, and shows `athletes.xlsx n'est pas un modèle utilisable : …`

The code never names the key. `Tracker.Message.` tells Tracker to compare that English with the answers. What follows, here `my-plugin.badTemplate`, is only a
unique name for the row.

### Several messages

A plugin has one `checkUpload` for all its uploads, and one `handleAction` for all its buttons. Each can return as many sentences as needed. `key` says which
upload is checked, and `action` which button was clicked:

```javascript
// helpers.data.js
export function handleAction({ action }) {
  if (action === 'print') return { success: false, message: 'There is nothing to print.' };
  if (action === 'export') return { success: true, message: '3 files were exported.' };
}
```

Each sentence has its own line in `texts.js`, with its own key:

```javascript
// texts.js
export const TEXTS = {
  'Tracker.Message.my-plugin.badTemplate': '{0} is not a usable template: {1}',
  'Tracker.Message.my-plugin.nothing': 'There is nothing to print.',
  'Tracker.Message.my-plugin.exported': '{0} files were exported.'
};
```

Tracker does not know which function or button an answer comes from: it looks only at the sentence.

- **The whole answer must match one line.** Two sentences returned together stay in English, unless a line has both.
- **When two lines match the same answer,** the one with the most fixed text is used.

`error`, such as `file_exists`, is a code for the page. It is never translated.

`plugins/OBS` is an example, if you have it.
