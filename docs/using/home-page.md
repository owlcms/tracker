# The Home Page and Its Settings

Each plugin has a card on the home page. The cards are grouped in sections, such as **Standard Scoreboards** or **Documents**. Click a section
to open it.

## Opening a page

- A card for a platform has one button for each platform. The page opens in a new tab.
- A card for the whole competition has one **Open** button, or **Generate** for a document.

The address of the page can be copied, for example to a browser source in OBS.

## Settings

The **Settings** button, under the description of a card, opens the settings of the plugin. They apply to all the platforms.

In the dialog:

- **Open** shows the page with what is on the screen, saved or not. When there are several platforms, there is one button for each, such as
  **Open A** and **Open B**.
- What you choose stays in use without being saved: the buttons of the card, and the dialog when you open it again, have it until the home page is loaded again.
- **Save as Defaults** keeps the values for the next times.

## Cards with a list: several sets of settings

Some plugins can be set up several times, each time with its own settings and files. With **Credentials**, for example, you can set up the badges of
several competitions in advance. A set does not have to be a competition: it can also be another visual style, language or paper size. Each set is an
*instance* of the plugin. The card then has, under its description, a list with two buttons:

```
[ Junior Championships  v ]  [⚙]  [+]
```

- The **list** selects the instance. The buttons of the card open that one.
- The **cogwheel** opens its settings. The dialog also has **Save**, **Copy As New**, **Download** and **Delete**. With **Credentials**, what is not saved is forgotten when the dialog closes.
- **+** creates a new instance, from the standard files and settings.

Some instances come with the plugin, such as **Default** for the standard scoreboards. They are first in the list, and cannot be deleted. Their settings can be changed.

## Theme and style of the scoreboards

A **theme** has the colors, the logos and the fonts. A **style** is one of its four layouts, as in OWLCMS: **No Grid**, **Grid**, **Public** for the screens of the room, and **Transparent** for the video stream.
All the scoreboards share them. At the top of the **Standard Scoreboards** section:

- **Default Theme** and **Default Style** select those of all the scoreboards; the saved settings of a scoreboard can override them. Choose **Apply**. They are **OWLCMS** and **No Grid** until you select others.
  On a phone or a small tablet, the scoreboards have **Mobile-Responsive**, which has no styles, in the place of the selected theme.
- **New Theme** makes a theme, which you or Claude can change.
- **Open Themes Directory** opens the folder of your themes. It is only there when the browser is on the computer of Tracker.

The list on the card of a scoreboard shows the theme and the style that it has:

```
[ Default (OWLCMS, Public)  v ]  [⚙]  [+]
```

For an exception, such as the warmup area, choose **+** and type a name such as *Warmup*, then select a **Theme** or a **Style** in its settings and choose **Save**. **Copy As New**, in the settings of another one, starts from what that one has. What you leave empty follows the selection for all the scoreboards.

The buttons of the card open what it shows: the address has the theme and the style, such as `/rankings?theme=owlcms&style=public`. An address without them, such as `/rankings`, follows what is selected.

See [Changing the theme of a scoreboard](../plugins/scoreboard-themes.md).

## A scoreboard for the whole session

**Scoreboard with Ceremonies** shows one page after the other, at the same time as the public scoreboard of OWLCMS does:

| Page | When |
|---|---|
| the start list | from the selection of the session until the countdown to the first snatch |
| the scoreboard | the rest of the time |
| the medals | during the medal ceremony |

Its settings have the address of each page. They start as pages of Tracker: `/start-order`, `/start-list` and
`/medals`. The three have the theme and the style of this page. An address that starts with `/displays` is a page of OWLCMS. The platform is added to the address. If the start list or the medals are empty, the scoreboard stays.

## Settings of a platform

Some settings differ from one platform to the other, such as the cameras of **Stream Control**. Such a plugin also has a cogwheel next to the
button of each platform:

```
[ Canadian Junior Championships  v ]  [⚙]  [+]      settings for all the platforms

SELECT PLATFORM
[ Platform A                                ]  [⚙]      settings of platform A only
[ Platform B                                ]  [⚙]      settings of platform B only
```

A card without a cogwheel next to its platforms has nothing to set for each platform.

In the dialog of a platform, **Reset** shows the default values again. They are used once you click **Save**, or **Save as Defaults**.

**Copy As New** saves the settings on the screen for a new platform, before you add it in OWLCMS. Give it exactly the name that it will have there.

A platform that has saved settings, but is not in OWLCMS, is grey. You prepared it with **Copy As New**, it was removed or renamed in OWLCMS, or the
settings are from another competition. Its page cannot be opened, but its cogwheel still works: change the settings, or click **Delete** to remove them.
If you rename a platform in OWLCMS, open the old one, use **Copy As New** with the new name before you rename it, then delete the old one.

## Language

The list at the top of the page selects the language. It is the one of OWLCMS when the page is opened with the **Plug-ins** menu entry.
`?lang=fr` can be added to the address of a page.

The **Language** of a standard scoreboard is blank in its settings. The scoreboard is then in the language of the home page, and the buttons of its card have this language in their address. A screen that opens an address without `lang` is
in the language of its browser. To keep a scoreboard in one language, select it and choose **Save**.

## Where your settings are

What you save or upload is in the `settings` folder of Tracker, in a folder for each plugin and instance. The control panel copies it when it
updates OWLCMS. Passwords are encrypted, and can only be read on the computer that saved them.

## Sections of the home page

The sections depend on how Tracker is started:

| Tracker | Sections, in order |
|---|---|
| built-in, started with OWLCMS | Documents, Video, Jury, Team Scoreboards, Standard Scoreboards, Checkpoints |
| separate | Standard Scoreboards, Team Scoreboards, Documents, Video, Jury, Checkpoints |
| in the cloud, from the Docker image | Standard Scoreboards, Team Scoreboards, Documents, Video |

A section is there only when it has a card. Attempt Information, for instance, is for the plugins that you add: none of the standard ones is in it.
The Docker image does not contain Jury Replays and Checkpoints, which belong on the computer of the competition. To choose the sections, create `plugins/categories.json`:

```json
{
  "categories": [
    "standard",
    "jury",
    { "category": "documents", "title": "Paperwork" },
    { "category": "team", "hidden": true }
  ]
}
```

A text is a section with its usual title. An object can give another title, or hide the section. The `plugins` folder is kept when Tracker is
updated. Restart Tracker after you change the file.
