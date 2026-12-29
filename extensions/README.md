# Extensions

Extensions change the scores or the options of a standard plugin. How to make one is described in [Extending a plugin](../docs/plugins/extensions.md).

Since Tracker 4.0, the extensions of an installed Tracker are in its `plugins/` folder. This folder is only for those who run Tracker from its sources and
have extensions here as Git submodules:

- `npm run init` adds a submodule: it asks for the address of its repository and its name.
- `npm run deinit` removes it.
