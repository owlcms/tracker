# Working with an AI Agent

You can describe a plugin in plain language, and let an AI coding agent, such as Claude Code, write it. For a first plugin, follow
[A clock, made with Claude](clock.md): it shows how to install Claude Code, where to start it, and each request. This page is for the next ones.

## What the agent needs

The agent must know where the `plugins` folder of your Tracker is, and be able to read the documentation, the samples and the standard plugins. An installed
Tracker does not have these. For the clock, [one request](clock.md#_3-tell-it-where-to-work) gives all this to Claude, which keeps it in the `CLAUDE.md` file of the
folder `tracker-work`. Start Claude in that folder again for your other plugins.

With the [sources of Tracker](setup.md#with-the-sources-of-tracker), start the agent in the folder of the repository: everything is there. Leave out
`tracker-source` in the requests below.

## The first request

Say what is on the screen, whether it is for a platform, what the user can choose, and what to start from. For example:

> Read `docs/plugins/architecture.md` and `docs/plugins/config.md` in `tracker-source`.
>
> Create a plugin named `top-lifters` in the `plugins` folder of my Tracker, starting from the sample `docs/examples/current-athlete` of `tracker-source`. For the current session of a platform, it
> shows the five athletes with the best total: rank, name, team and total. The current athlete is highlighted.
>
> The user can choose the number of athletes, for all the platforms, and the colors of each platform. It is a video overlay: the page is transparent around the
> table.

The first line matters. Without it, agents often compute in the page, or write in the wrong folder.

For each setting, say whether it is **the same for all the platforms** or **a setting of each platform**.

## Then, one change at a time

Reload the page after each change, and say what you see.

> Add the flag of the team before its name.

> When there is no session under way, show nothing.

> The names are cut when they are long. Use a smaller font for these.

- **Point to something that exists**: "the same decision lights as in the lower third". The standard plugins are in `src/plugins/` of `tracker-source`.
- **Give a picture**: a screenshot, or a drawing of what you want.
- **Give an example of the format**: "a failed lift is shown in parentheses, as (120)".
- **Give the error message** of the home page as it is, with the file and the line.
- **Let the agent see the data.** With the sources of Tracker, start it in [learning mode](setup.md#see-what-owlcms-sends) during a session, then ask the agent to
  read `samples/`.

## Starting from a standard plugin

> Copy `src/plugins/scoreboards/lifting-order` of `tracker-source` to `club-order` in the `plugins` folder of my Tracker, and change the name in `config.js`. Do not change anything else yet.

Check that the copy works before you ask for changes. The copy must have another name: with the same one, it would replace the standard plugin.

## Before you use it at a competition

Ask the agent to check its work against the rules:

> Check this plugin against "Rules that avoid problems" in `docs/plugins/architecture.md` of `tracker-source`. List what does not follow them.

Then try it with OWLCMS: a session with good lifts and failed lifts, a break, the end of the session, and two platforms if you have them.
