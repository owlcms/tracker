# Letting the User Upload Files

An uploaded file, such as a logo, belongs to an instance of the plugin: it goes in the `files/` folder of its settings folder. See
[Instances and settings](instances.md).

## An option with an Upload button

Give `upload` to an option of type `select` or `ordered-list`. This is all there is to write, in `plugins/my-plugin/config.js`:

```javascript
export default {
  name: 'My Plugin',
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

The settings dialog has an **Upload** button, and the uploaded files are the choices, after those in `options` (`''` is shown as None). Tracker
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

For the page `/my-plugin/senior-open`, that is `/local/my-plugin/senior-open/files/<name>`. Anyone who can open Tracker can read the uploaded files.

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

## Refusing a file for what is in it

Suppose that you ask Claude for a plugin that makes badges from an Excel template. While it writes the code that reads the template, Claude can also add a
check, so that a template that cannot be used is refused when it is uploaded, and not later, when the badges are printed. **Credentials** has such a check.

It is an extra check, on top of those of Tracker, and replaces nothing:

```
uploaded file
    │
    ▼
Tracker's checks      the file name, the type, not empty, the size      always done
    │ accepted
    ▼
checkUpload           the check of the plugin, if it has one            can only refuse more
    │ accepted
    ▼
the file is saved
```

The check is a function named `checkUpload`, in `helpers.data.js`. It returns the message for the user, or nothing when the file is good:

```javascript
export function checkUpload({ fileName, content }) {
  try {
    buildLayout(content); // the function of the plugin that reads the template
  } catch (error) {
    return `${fileName} is not a usable template: ${error.message}`;
  }
}
```

The user then reads `athletes.xlsx is not a usable template:`, followed by the reason, and the previous template is kept. To have the message translated, see
[Translating a plugin](translations.md#the-messages-of-handleaction-and-checkupload).

## Saving a file from the code

To save a file that the plugin makes itself, with the same checks as an upload:

```javascript
import { savePluginFile } from '$lib/server/plugin-files.js';

const result = savePluginFile({ instance, fileName: 'titles.json', content: Buffer.from(text), accept: '.json', overwrite: true });
```

It returns `{ success, message, fileName }`. Without `overwrite: true`, a file that exists is not replaced, and `error` is `file_exists`.

## Choices and buttons that the plugin handles itself

Most plugins do not need this: `upload` is enough.

Select options can use `refreshAction` to obtain choices from a plugin action.
The action returns `optionChoices: { optionKey: [{ value, label }] }`.
The `actions` of a select are buttons next to it. An entry can ask for a text
with `prompt: { key, question, default }`: the answer is given to the action as the option `key`, and the
default `'competitionName'` stands for the name of the competition. The rest of this section is for the plugins that handle an uploaded file themselves. An `actions` entry can set `upload: true`, `accept` (a browser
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
