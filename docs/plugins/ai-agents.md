# Your Next Plugin

You have [made a clock](clock.md). For another plugin, start Claude in the same `tracker-work` folder: it already knows where your Tracker is, and where the
documentation and the samples are.

```bash
cd ~/tracker-work
claude
```

Then describe what you want, in plain language.

## The first request

Say what is on the screen, whether it is for a platform, what the user can choose, and what to start from. For example:

> Read `docs/plugins/architecture.md` and `docs/plugins/config.md` in `tracker-source`.
>
> Create a plugin named `top-lifters` in the `plugins` folder of my Tracker, starting from the sample `docs/examples/current-athlete` of `tracker-source`. For the current session of a platform, it
> shows the five athletes with the best total: rank, name, team and total. The current athlete is highlighted.
>
> The user can choose the number of athletes, for all the platforms, and the colors of each platform. It is a video overlay: the page is transparent around the
> table.

The first line matters. Without it, Claude may compute in the page, or write in the wrong folder.

For each setting, say whether it is **the same for all the platforms** or **a setting of each platform**.

## Then, one change at a time

Reload the page after each change, and say what you see.

> Add the flag of the team before its name.

> When there is no session under way, show nothing.

> The names are cut when they are long. Use a smaller font for these.

- **Point to something that exists**: "the same decision lights as in the lower third". The standard plugins are in `src/plugins/` of `tracker-source`.
- **Give a picture**: a screenshot, or a drawing of what you want.
- **Give an example of the format**: "a failed lift is shown in parentheses, as (120)".
- **Give the error message** of the **Plug-ins** page as it is, with the file and the line.

## Starting from a standard plugin

> Copy `src/plugins/scoreboards/lifting-order` of `tracker-source` to `club-order` in the `plugins` folder of my Tracker, and change the name in `config.js`. Do not change anything else yet.

Check that the copy works before you ask for changes. The copy must have another name: with the same one, it would replace the standard plugin.

## Before you use it at a competition

Ask Claude to check its work against the rules:

> Check this plugin against "Rules that avoid problems" in `docs/plugins/architecture.md` of `tracker-source`. List what does not follow them.

Then try it with OWLCMS: a session with good lifts and failed lifts, a break, the end of the session, and two platforms if you have them.
