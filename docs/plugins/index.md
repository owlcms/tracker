# Creating Plugins

A plugin adds a page to Tracker: a scoreboard, a video overlay, a team ranking, a document to print. It is a folder with three small files:

| File | |
|---|---|
| `config.js` | what the plugin is, and what the user can choose |
| `helpers.data.js` | prepares the data, on the server |
| `page.svelte` | shows the data, in the browser |

You can describe what you want to an AI agent, or write it yourself.

## Start here

| You want to | Read |
|---|---|
| have Claude write the plugin | [A clock, made with Claude](clock.md): each step, with the requests to type. Then [What is in the clock](clock-folder.md) explains the result. |
| write it yourself | [Setting up](setup.md), then [Two sample plugins](first-plugins.md) |
| change the scores of the team scoreboard | [Extending a plugin](extensions.md) |

In all cases, read [How a plugin should be built](architecture.md) before you use your plugin at a competition: what goes in each file, where the
data comes from, and the rules that avoid problems.

## Reference

- [The folder of a plugin, and `config.js`](config.md): the files, and all the keys and options
- [Instances and settings](instances.md): the same plugin set up several times, and the settings of each platform
- [Extending a plugin](extensions.md): your own scores in the team scoreboard
- [Letting the user upload files](uploads.md): logos, backgrounds, videos
- [Translating a plugin](translations.md)
- [Working with an AI agent](ai-agents.md): what to ask, and how to check the result
- [Keeping your plugins in their own repository](own-repository.md)
