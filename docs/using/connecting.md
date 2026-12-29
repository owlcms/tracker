# Starting and Connecting

## With the OWLCMS control panel

With OWLCMS 70 and control panel 4.0 or later, there is nothing to install. Start OWLCMS from the control panel: the built-in Tracker starts
with it. In OWLCMS, the **Plug-ins** menu entry opens the Tracker home page.

## A separate Tracker

A Tracker can also run on its own, on the same computer, on another one, or [in the cloud](https://github.com/owlcms/tracker/blob/main/docs-extra/development/fly.md). Its address is then given
to OWLCMS:

1. In OWLCMS, go to **Prepare Competition → Language and System Settings → Connections → URL for Video Data**.
2. Enter the address of Tracker, ending with `/ws`:

| Where Tracker runs | Address |
|---|---|
| the same computer | `ws://localhost:8096/ws` |
| another computer | `ws://<name or IP of that computer>:8096/ws` |
| a secured server | `wss://<name of the server>/ws` |

Nothing else has to be changed in OWLCMS. The home page shows **Connected** and the number of platforms once OWLCMS has sent the competition.
Until then, it only says that it is waiting.

## Version mismatch

Tracker refuses an OWLCMS that is too old, and shows **Protocol version mismatch**, with the version that it received and the one that it
requires. Update OWLCMS.
