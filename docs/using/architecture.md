# How Tracker Works

Tracker receives the competition from OWLCMS as it happens, and makes the pages that show it: scoreboards, video overlays and documents.

```
┌──────────┐   the competition,   ┌──────────┐     pages     ┌──────────────────────────┐
│  OWLCMS  │   and each change    │  Tracker │    and new    │         browsers         │
│          │ ───────────────────► │          │ ────────────► │ screens, OBS, phones     │
└──────────┘                      └──────────┘     data      └──────────────────────────┘
```

## Who does what

| | |
|---|---|
| **OWLCMS** | runs the competition. It decides the lifting order, records the attempts and the decisions, and computes the ranks and the records. |
| **Tracker** | keeps a copy of what OWLCMS sends, and lays it out as pages. It does not decide anything about the competition. |
| **Browser** | shows a page, and counts down the clock. |

## What OWLCMS sends

- the competition: athletes, teams, categories, records;
- what changes on each platform: the current athlete, the lifting order, the weights requested;
- the starts and stops of the clock, and the decisions of the referees and of the jury;
- the files that some pages need: flags, logos, pictures of the athletes, translations.

## When a page is open

1. The browser asks Tracker for a page, such as the scoreboard of platform A.
2. Tracker prepares what that page shows.
3. When something changes, Tracker tells the browsers, and they show the new data. For the clock, only the start and the stop are sent: the browser counts.

Tracker prepares the data once, and gives it to all the screens that show the same thing. Many screens therefore cost little.

## Where Tracker runs

With OWLCMS 70 and the control panel, Tracker runs on the same computer as OWLCMS, and starts and stops with it. The screens and the video computers only
need a browser, and a network access to that computer, on port 8096.

A Tracker can also run on another computer, or in the cloud: see [Starting and connecting](connecting.md).

**Tracker has no sign-in.** Anyone who can reach it on the network can open its pages, including the home page and its settings.

## What Tracker keeps

The `tracker` folder of OWLCMS has:

```
tracker/
  plugins/     the plugin code that you add
  settings/    what you save and upload for the plugins
  cache/       flags, logos and pictures received from OWLCMS; OWLCMS sends them again if it is deleted
  logs/        what happened, to report a problem
  build/       Tracker itself
```

The control panel copies `plugins` and `settings` when it updates OWLCMS. Delete `cache` only while Tracker is stopped.

## If something stops

- **OWLCMS does not need Tracker.** The competition continues if Tracker stops.
- **When Tracker starts again,** OWLCMS sends the competition again, and the open pages reconnect.

## Adding your own pages

Each scoreboard, overlay and document is a **plugin**. You can add yours, without changing Tracker: see [Make a plugin with Claude](../plugins/clock.md), or
[Writing plugins](../plugins/index.md) for developers.
