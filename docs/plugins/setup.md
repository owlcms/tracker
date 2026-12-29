# Setting Up

A plugin is a folder of text files in the `plugins/` folder of Tracker. Tracker prepares it when a page is opened: there is nothing to
compile, and no restart. There are two ways to work. The plugin is the same in both, and can be copied from one to the other.

| | With an installed OWLCMS | With the sources of Tracker |
|---|---|---|
| To install | OWLCMS 70 or later, with the control panel | Node.js, Git and the Tracker repository |
| Good for | most plugins, written by you or by an AI agent, and changes made at a competition | plugins kept in a Git repository, and work on Tracker itself |
| `plugins/` is in | the `tracker` folder of OWLCMS | the folder of the repository |

To write the files yourself, you need a text editor. [Visual Studio Code](https://code.visualstudio.com/) is a good choice. To have Claude write them, you do
not need one: follow [A clock, made with Claude](clock.md).

## With an installed OWLCMS

1. Start OWLCMS from the control panel. The built-in Tracker starts with it.
2. In the control panel, use **Open OWLCMS Installation Directory**, and go to the folder of the version that you use, then to `tracker/plugins`.
3. Put your plugin there, in a folder of its own.
4. In the OWLCMS menu, click **Plug-ins**. This opens the home page of Tracker, which has a card for your plugin. If it was already open, reload it.

The control panel copies `tracker/plugins` and `tracker/settings` when it updates OWLCMS.

## With the sources of Tracker

### Install

1. Install [Node.js](https://nodejs.org/), the **LTS** version, and Git. On Windows, install [Git for Windows](https://git-scm.com/download/win):
   the commands are written for its **Git Bash** shell. On macOS, `xcode-select --install` installs Git.
2. Get Tracker:

   ```bash
   git clone https://github.com/owlcms/tracker.git
   cd tracker
   npm install
   ```

3. Open the `tracker` folder in Visual Studio Code.

Git ignores what is in `plugins/`, so your plugins stay apart from Tracker. To keep them in a Git repository of your own, see
[Keeping your plugins in their own repository](own-repository.md).

### Start

```bash
npm run dev
```

Tracker is at http://localhost:8096. In Visual Studio Code, the **tracker normal** entry of **Run and Debug** does the same.

The built-in Tracker of OWLCMS uses the same port. If OWLCMS is started from the control panel, uncheck the box that runs the built-in Tracker.

### Connect OWLCMS

In OWLCMS, go to **Prepare Competition → Language and System Settings → Connections → URL for Video Data**, and enter:

```
ws://localhost:8096/ws
```

### See what OWLCMS sends

`npm run dev:learning` starts Tracker in learning mode, as does the **tracker learning** entry. Each message from OWLCMS is saved as a file in
`samples/`, with its fields. This shows which data is available. An AI agent can read these files too.

## Changing a plugin

Save the file, then reload the page in the browser.

- If there is an error in a file, the last version that worked stays in use. The home page gives the file and the line.
- A plugin that keeps connections or timers open needs a restart of Tracker.

## When something does not work

| What you see | What to check |
|---|---|
| There is no card on the home page | Reload the home page, and look for an error message. The plugin needs a `config.js`, and its category must not be hidden (see `category` in [config.js](config.md#configjs)). |
| `Plugin "..." not found` | The address is the name of the folder that has `config.js`: `plugins/my-overlay/` is `/my-overlay`. With `instances: true`, it is `/my-overlay/<instance>`. |
| `the name "..." is already used` | Another plugin has the same folder name. Give yours another name. |
| `'$lib/...' is not provided by this version of the tracker` | The file does not exist in Tracker. Check the spelling. |
| The page is empty | OWLCMS is not connected, or no session is under way. In OWLCMS, open the Announcer page and use **Reload Session**. |
