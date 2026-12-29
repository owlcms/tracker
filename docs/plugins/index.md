# Writing Plugins

This section is for developers, who write the code of a plugin. **If you do not program**, see [Make a clock with Claude](clock.md) instead: you do not need
anything that is here.

A plugin adds a page to Tracker: a scoreboard, a video overlay, a team ranking, a document to print. It is a folder with three small files:

| File | |
|---|---|
| `config.js` | what the plugin is, and what the user can choose |
| `helpers.data.js` | prepares the data, on the server |
| `page.svelte` | shows the data, in the browser |

## Start here

1. [Setting up](setup.md): with an installed OWLCMS, or with the sources of Tracker
2. [Two sample plugins](first-plugins.md): copy them, try them, change them
3. [How a plugin should be built](architecture.md): what goes in each file, where the data comes from, and the rules that avoid problems

## Reference

- [The folder of a plugin, and `config.js`](config.md): the files, and all the keys and options
- [Instances and settings](instances.md): the same plugin set up several times, and the settings of each platform
- [Extending a plugin](extensions.md): your own scores in the team scoreboard
- [Letting the user upload files](uploads.md): logos, backgrounds, videos
- [Translating a plugin](translations.md)
- [Keeping your plugins in their own repository](own-repository.md)
