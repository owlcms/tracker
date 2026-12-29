# Translating a Plugin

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

## The card and the options dialog

There is nothing to write in the code: the command finds the texts in `config.js`. When the
choices of a select are words, give them labels. Only the labels are translated; `options` has the values that are saved and used by the code:

```javascript
{ key: 'side', label: 'Side', type: 'select', default: 'left', options: ['left', 'right'], choiceLabels: { left: 'Left', right: 'Right' } }
```

## The page

Put its texts in `texts.js`, with keys that start with the name of the plugin. `{0}` and `{1}` stand for values:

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

## The messages of `handleAction` and `checkUpload`

Return them in English. Tracker finds the translation from the English when the key,
in `texts.js`, starts with `Tracker.Message.`:

```javascript
'Tracker.Message.vMix.noViewBox': '{0} has no viewBox.'
```

`error` is a code for the page, such as `file_exists`. It is never translated.

`plugins/OBS` and `plugins/books` are examples.
