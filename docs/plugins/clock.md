# A Clock, Made with Claude

This page makes a complete plugin without writing any code: a full-screen clock for each platform. You ask, and Claude Code writes the files.
You need OWLCMS 70, installed with the control panel, and nothing else: no Visual Studio Code, no Node.js, no Git.

At the end, the card of the clock has:

- a page for each platform;
- a **Settings** button, to choose the font and the size of the digits for all the platforms;
- a cogwheel next to each platform, to choose its colors.

## 1. Install Claude Code

Claude Code needs a paid Claude plan, or a Claude Console account.

| | Open | Type |
|---|---|---|
| macOS | Terminal | `curl -fsSL https://claude.ai/install.sh \| bash` |
| Windows | PowerShell | `irm https://claude.ai/install.ps1 \| iex` |
| Linux | a terminal | `curl -fsSL https://claude.ai/install.sh \| bash` |

Open a new window and type `claude --version`. If a Mac answers `command not found`, type this line, then open another window:

```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc
```

The Claude extension of Visual Studio Code does not install this command. If you already use the extension, you can open an empty folder there instead, and
make the same requests.

## 2. Start it

Start OWLCMS from the control panel. Its Tracker starts with it: there is nothing else to start. In the OWLCMS menu, **Plug-ins** opens the page that has a card
for each plugin. Your clock will be there.

In the same terminal as before, create a folder for Claude to work in, and start Claude there:

```bash
mkdir ~/tracker-work
cd ~/tracker-work
claude
```

The first time, it opens the browser to sign in. The next times, only the last two lines are needed.

Use this folder, and not one that you have for something else: Claude follows the instructions, and remembers the notes, of the folder where it starts.

Claude asks before it changes a file or runs a command. Read what it wants to do, and accept.

## 3. Tell it where to work

The first request tells Claude where your Tracker is, and gets what an installed Tracker does not have: the documentation, the samples and the sources.
In its first line, **replace 70.0.0 with your version**, as the control panel shows it.

> I use OWLCMS version **70.0.0**, installed with its control panel. Its Tracker is in this folder, where `<version>` is that version:
>
> - Windows: `%APPDATA%\owlcms\<version>\tracker`
> - macOS: `~/Library/Application Support/owlcms/<version>/tracker`
> - Linux: `~/.local/share/owlcms/<version>/tracker`
>
> Check that this folder exists and has a `plugins` folder. We will create plugins in that `plugins` folder. Do not change anything else in the OWLCMS folders.
>
> Tracker is part of OWLCMS 70, and starts with it. I open the plugins with the **Plug-ins** entry of the OWLCMS menu, which shows a card for each plugin. When you
> tell me how to try a plugin, start from there: do not ask me to start Tracker or to type an address. A new or changed plugin only needs the page to be reloaded.
>
> Download https://github.com/owlcms/tracker/archive/refs/heads/main.zip and extract it here, in a folder named `tracker-source`. It is only for reading:
> never change it. Before you write a plugin, read `docs/plugins/architecture.md` and `docs/plugins/config.md` in `tracker-source`.
>
> Write all this in a `CLAUDE.md` file here, with the full path of the `plugins` folder, so that you know it the next time.

Claude reads `CLAUDE.md` each time it starts in `tracker-work`. You do not have to say this again.

If the folder does not exist, the version is not written as in the control panel.

## 4. Ask for the clock

> Create a plugin named `clock` in the `plugins` folder of my Tracker, starting from the sample `docs/examples/current-athlete` of `tracker-source`. Do not look at `docs/examples/clock`: it
> is the solution of this exercise.
>
> Each platform has its own page. It shows the clock in the middle of a black screen, in large yellow digits: the time of the athlete, or the time
> of the break when there is one. It shows nothing between sessions. The card is in the Attempt Information section.

In the OWLCMS menu, click **Plug-ins**, then open the **Attempt Information** section. The **Clock** card has the list of the platforms. Open one, and start the
clock from the timekeeper page of OWLCMS. If the **Plug-ins** page was already open, reload it.

There is nothing to compile or restart. If the card is not there, look for a message on the **Plug-ins** page, and give it to Claude as it is.

## 5. Add the settings for all the platforms

> Add two settings that are the same for all the platforms: the name of the font, chosen in a list of fixed-width fonts for Windows and macOS, and the size
> of the digits, as a percentage of the height of the screen. If the computer that shows the page does not have the chosen font, it uses another
> fixed-width font.

Reload the **Plug-ins** page. The **Settings** button of the card now has the font and the size. Choose a font and a size, click **Open** to see the result, then **Save as Defaults** to
keep them.

## 6. Add the colors of each platform

> The color of the digits and the color of the background must be settings of each platform.

Reload the **Plug-ins** page. There is now a cogwheel next to each platform:

```
Clock
Full-screen clock of the platform: the time of the athlete, or the time of the break.
[⚙ Settings]                                            font and size, for all the platforms

SELECT PLATFORM
[ Platform A                                ]  [⚙]      colors of platform A only
[ Platform B                                ]  [⚙]      colors of platform B only
```

Give a different background to each platform, and open both pages.

## 7. Ask it to check its work

> Check this plugin against "Rules that avoid problems" in `docs/plugins/architecture.md` of `tracker-source`. List what does not follow them.

Then try the clock with OWLCMS: an athlete with one minute, an athlete with two minutes, a break, and the end of the session.

## The finished clock

The solution is in [`docs/examples/clock`](https://github.com/owlcms/tracker/tree/main/docs/examples/clock). Yours can be different and still be right. To use the
solution, copy its folder to `plugins/`.

[What is in the clock](clock-folder.md) shows what Claude wrote, and explains it.

## Afterwards

- When it updates OWLCMS, the control panel copies your plugins and their settings to the new version, so your clock stays. Tell Claude about the new version:

  > I now use OWLCMS version **70.0.1**. Change `CLAUDE.md`, and download `tracker-source` again.

- To make a plugin of your own, see [Working with an AI agent](ai-agents.md).
