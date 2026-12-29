# Keeping Your Plugins in Their Own Repository

Your plugins can be in a Git repository of their own, inside a copy of the Tracker repository. Here the repository is called `ohio`. Git ignores
the `plugins/` folder of Tracker, so the two repositories stay apart.

## Setup

```bash
git clone https://github.com/owlcms/tracker.git
cd tracker
npm install
git clone <ohio-url> plugins/ohio
```

Each plugin is a folder of `plugins/ohio`, and these folders can be grouped. The name of a plugin is that of the folder that has its `config.js`:
`plugins/ohio/video/our-lower-third/config.js` is at `/our-lower-third`. This name must be different from that of all the other plugins,
including the standard ones.

The files that several plugins use can be in `plugins/ohio/lib/`.

## A Visual Studio Code workspace

With a workspace saved in your own repository, you see both folders and have your own settings.

1. **File → Open Folder…** and select `tracker/plugins/ohio`.
2. **File → Add Folder to Workspace…** and select the `tracker` folder.
3. **File → Save Workspace As…** and save it as `tracker/plugins/ohio/ohio.code-workspace`.

From then on, open this file with **File → Open Workspace from File…**. It looks like this, with paths that start from its own location:

```json
{
  "folders": [
    { "path": ".", "name": "ohio" },
    { "path": "../..", "name": "tracker" }
  ]
}
```

Commit this file to `ohio`. Put your settings in its `"settings"` block, or in `plugins/ohio/.vscode/settings.json`. Do not change
`tracker/.vscode/settings.json` or `tracker/tracker.code-workspace`: they belong to Tracker, and would conflict when you update it.

The Source Control view shows the two repositories. Choose the one that you are committing to at the top of the view.

## Daily use

To update Tracker:

```bash
cd tracker
git pull
npm install
```

Commit your own work in Visual Studio Code, or with Git:

```bash
cd tracker/plugins/ohio
git add -A
git commit -m "..."
git push
```

## Delivering the plugins

Copy the `ohio` folder to the `plugins/` folder of the Tracker that uses it, such as `tracker/plugins/` in OWLCMS. It does not need to be built.

To make a Tracker package that includes it, use `npm run zip -- --standard --checkout ohio`. See [Building and releasing](https://github.com/owlcms/tracker/blob/main/docs-extra/development/building.md#custom-zip-plugin-selection).

## If your plugins were made for Tracker 3

Plugins used to be in `src/plugins/custom/ohio`. Move the folder to `plugins/ohio`, and change the workspace file as shown above. Commit and push your work first.

The code usually works as it is, with these differences:

- `import.meta.glob` is not available. Import the files by their names.
- Files are found from the folder of the plugin, not with a path that starts with `src/plugins/`.
- Saved settings and uploaded files are in `settings/`: see [Instances and settings](instances.md).

If `ohio` is a submodule of your copy of Tracker, remove it first. **This deletes the files of `ohio` from this computer**; the setup brings them back.

```bash
cd tracker
git submodule deinit -f src/plugins/custom/ohio
git rm -f src/plugins/custom/ohio
rm -rf .git/modules/src/plugins/custom/ohio
git commit -m "Unregister ohio submodule"
```
