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
- **+** creates a new instance, from the standard files and settings. The cards of the **Standard Scoreboards** do not have it: their instances are the themes, which they share. **New Theme**, at the top of the
  section, makes one for all of them.

Some instances come with the plugin, such as the themes of the standard scoreboards: **Mobile-Responsive** and **OWLCMS**. They are first
in the list, and cannot be deleted. Their settings can be changed, and **Copy As New** makes another scoreboard with the same theme.

## Themes

At the top of the **Standard Scoreboards** section:

- **Theme for all the scoreboards** selects one theme, such as that of the competition. All the cards then start with it, and the addresses without a theme, such as `/rankings`, open it, with its
  saved settings. You can still select another theme on a card. With **None**, each scoreboard has the first theme of its list.
  Until you choose **Apply** for the first time, the cards start with **OWLCMS**, and the addresses without a theme are as in Tracker 4.0. A card always opens the theme and the style that it shows.
- **Style**, next to it once a theme is selected, is the style that the cards open. Choose **Apply** to have the two on all the cards.
- **New Theme** makes a theme, which you or Claude can change. It is then in the list of each of the standard scoreboards.
- **Open Themes Directory** opens the folder of your themes. It is only there when the browser is on the computer of Tracker.

As in OWLCMS, the themes have four styles: **No Grid**, **Grid**, **Public** for the screens of the room, and **Transparent** for the video stream. Choose it on the card of a scoreboard, under the theme:
the page opens with the style in its address, such as `/rankings?public=true`. The browser remembers the choice, as for the theme. It does not change the pages that are already open.

See [Changing the theme of a scoreboard](../plugins/scoreboard-themes.md).

## A scoreboard for the whole session

**Scoreboard with Start List and Medals** shows one page after the other, at the same time as the public scoreboard of OWLCMS does:

| Page | When |
|---|---|
| the start list | from the selection of the session until the countdown to the first snatch |
| the scoreboard | the rest of the time |
| the medals | during the medal ceremony |

Its settings have the address of each page. They start as pages of Tracker: `/start-order/owlcms`, `/start-list/owlcms` and
`/medals/owlcms`. The style on the card is for the three pages, and starts with **Public**. An address that starts with `/displays` is a page of OWLCMS. The platform is added to the address. If the start list or the medals are empty, the scoreboard stays.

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
