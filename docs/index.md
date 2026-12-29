# OWLCMS Tracker

Tracker receives the competition from OWLCMS as it happens, and shows it as scoreboards, video overlays and documents. You can use the
standard ones, or create your own.

It needs **OWLCMS 69** or later. With OWLCMS 70 and the control panel, Tracker is included, and opens with the **Plug-ins** menu entry.

## Where to start

| You want to | Read |
|---|---|
| start Tracker and connect OWLCMS | [Starting and connecting](using/connecting.md) |
| choose a scoreboard and set it up | [The home page and its settings](using/home-page.md) |
| create a scoreboard, an overlay or a document | [Creating plugins](plugins/index.md). [A clock, made with Claude](plugins/clock.md) shows each step. |
| understand or change Tracker itself | [Architecture](development/architecture.md) |

The changes of each version are in the [release notes](https://github.com/owlcms/tracker/blob/main/ReleaseNotes.md). The WebSocket messages that
OWLCMS sends, and the functions that give their content, are documented in [tracker-core](https://github.com/owlcms/tracker-core).
