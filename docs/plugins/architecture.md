# How a Plugin Should Be Built

The rule is short: **the server prepares, the page shows.** Everything is computed in `helpers.data.js`, once. `page.svelte` only puts it on
the screen.

```
OWLCMS                 decides: lifting order, results, ranks, records
   │  sends the database and each change
   ▼
competition hub        keeps the latest state of the competition and of each platform
   │  competitionHub.getCurrentAthlete({ fopName })
   ▼
helpers.data.js        on the server: selects, groups, sorts, formats       ◄── options, instance
   │  returns only what is shown
   ▼
page.svelte            in each browser: shows data, applies options and styles
```

There can be hundreds of browsers, some of them slow. What is computed on the server is computed once for all of them.

## What goes where

| File | Does | Does not |
|---|---|---|
| `config.js` | gives the name, the category, whether there is a platform, and the options | contain code |
| `helpers.data.js` | reads the hub, selects, sorts, computes, formats, translates | compute again what OWLCMS has decided, such as the ranks |
| `page.svelte` | shows `data`, with the colors, sizes and positions in `options` | sort, filter, compute, or read data from elsewhere |

For example, to show the three best athletes:

```javascript
// helpers.data.js: right
export function getScoreboardData(fopName) {
  const athletes = competitionHub.getSessionAthletes({ fopName });
  const best = athletes.filter((athlete) => Number(athlete.total) > 0).sort((a, b) => b.total - a.total).slice(0, 3);
  return { best: best.map(({ fullName, total }) => ({ name: fullName, total })) };
}
```

```svelte
<!-- page.svelte: wrong. Each browser receives all the athletes, and sorts them at each change -->
{#each data.athletes.sort((a, b) => b.total - a.total).slice(0, 3) as athlete}
```

## With or without a platform

Decide this first: it changes where the data comes from, and when the page is refreshed.

| | No platform | One page for each platform |
|---|---|---|
| Examples | competition name, team rankings of the whole meet, medal count | current athlete, scoreboards, timer |
| `config.js` | `fopRequired: false` | `fopRequired: true`, or nothing |
| Address | `/competition-name` | `/current-athlete?fop=A` |
| `fopName` in `getScoreboardData` | `'*'`: do not use it to ask for data | the name of the platform |
| Main source | `competitionHub.getDatabaseState()` | `getFopUpdate`, `getCurrentAthlete`, `getSessionAthletes`, with `{ fopName }` |
| Refreshed when | something changes on any platform, or OWLCMS sends the database again | something changes on this platform, or OWLCMS sends the database again |

If a competition has only one platform, `?fop=` can be left out.

## Where the data comes from

| To get | Call |
|---|---|
| the competition: name, city, dates, settings | `competitionHub.getDatabaseState()?.competition` |
| the current, next or previous athlete | `competitionHub.getCurrentAthlete({ fopName })`, `getNextAthlete`, `getPreviousAthlete` |
| the athletes of the session, by start number | `competitionHub.getSessionAthletes({ fopName })` |
| the lifting order | `competitionHub.getLiftingOrderEntries({ fopName })` |
| what the platform is doing: athlete, break, ceremony | `competitionHub.getFopUpdate({ fopName })?.mode` |
| all the athletes of the competition | `competitionHub.getDatabaseState()?.athletes` |
| a word already translated by OWLCMS | `competitionHub.translate('Scoreboard.Total', options.language)` |

- **For a session, use the session athletes.** OWLCMS prepares them for display, with their ranks and attempts. The athletes of the database are for the
  other sessions, and have other fields.
- **There may be no data.** Before OWLCMS connects, and after it disconnects, these functions return `null` or an empty list. Return
  empty values, so that the page shows nothing.

The complete list, with the fields, is in `docs/API_REFERENCE.md` of [tracker-core](https://github.com/owlcms/tracker-core).

## The wrapper page

`page.svelte` is not a complete web page. All the plugins are shown by the same page, which is part of Tracker: the **wrapper page**. The browser opens
the wrapper page, and the wrapper page shows the `page.svelte` of the plugin inside it.

```
browser opens /current-athlete?fop=A
   │
   ▼
wrapper page           asks the server for the data, listens for the changes
   │  data, options, config
   ▼
page.svelte            shows them
```

The wrapper page gives these to `page.svelte`, which declares the ones that it uses with `export let`:

| | Contains |
|---|---|
| `data` | what `getScoreboardData` returned, with the clock and the decision kept up to date |
| `options` | the options of the plugin, with the values for this page |
| `config` | the content of `config.js` |

It also shows "Loading..." until there is data, and stops asking for data when its browser tab has been hidden for a while.

The names in the code of Tracker often say "scoreboard" for any plugin: `getScoreboardData` is also the function of a document or of a video overlay.
The wrapper page is `src/routes/[...plugin=plugin]/+page.svelte`. There is no need to read or change it to write a plugin.

## The life of a page

1. The browser opens the address. Tracker finds the plugin and the instance, and puts together the `options`.
2. It calls `getScoreboardData(fopName, options, { instance })`, and the page shows the result.
3. Something changes in OWLCMS. Tracker tells the wrapper pages, which ask for the data again. Tracker calls the function once for all the
   pages of a platform that have the same options, and gives the same answer to all of them.
4. The wrapper page gives the new `data` to `page.svelte`, and Svelte changes what is different on the screen.

Tracker and its wrapper page do steps 1, 3 and 4: the plugin has no code for them. It does not open connections, and does not use a timer to ask for data.

A page with `category: 'documents'` is different: it is produced once, when it is opened, and is not refreshed.

## The default Tracker configuration UI styles

A plugin that has its own control page can use the default Tracker configuration UI styles, which are those of the home page and of its settings dialogs. They are at `/plugin-styles/lumo.css`.
The page also gets the light or dark preference saved on the home page. The styles are scoped to `.lumo-app`, so they do not affect scoreboards or overlays. They are not the
[themes of the scoreboards](scoreboard-themes.md).

```svelte
<script>
  import { onMount } from 'svelte';
  import { colorScheme, initColorScheme, COLOR_SCHEME_KEY } from '$lib/theme.js';

  onMount(() => {
    initColorScheme();
    const changed = (event) => {
      if (event.key === COLOR_SCHEME_KEY || event.key === null) initColorScheme();
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  });
</script>

<svelte:head><link rel="stylesheet" href="/plugin-styles/lumo.css" /></svelte:head>
<div class="lumo-app" data-color-scheme={$colorScheme}>
  <button class="lumo-btn lumo-btn-primary">Save</button>
</div>
```

The `storage` listener updates an open page when the preference changes in another tab. The stylesheet and
`$lib/theme.js` come from Tracker; they do not need to be copied into the plugin.

## Clocks and decisions

These must be shown at once, so Tracker does not call the plugin for them. On the page of a platform, the wrapper page changes these fields of `data` directly:
`timer`, `breakTimer`, `decision` and `displayMode`. Return the same fields from `getScoreboardData`, so that they are there when the page opens:

```javascript
import { competitionHub } from '$lib/server/competition-hub.js';
import { extractTimerAndDecisionState } from '$lib/server/timer-decision-helpers.js';

export function getScoreboardData(fopName) {
  const { timer, breakTimer, decision } = extractTimerAndDecisionState(competitionHub.getFopUpdate({ fopName }));
  return { timer, breakTimer, decision };
}
```

```svelte
<script>
  import CountdownTimer from '$lib/components/CountdownTimer.svelte';
  export let data;
</script>

<CountdownTimer timerData={data.timer} />
```

The countdown runs in the browser: the server sends only the start and the stop. The sample [`clock`](clock-folder.md) is a complete example.

If `getScoreboardData` uses the decision to compute something else, add `refreshOnDecision: true` to `config.js`. Tracker then also calls the
function when the clock or the decision changes.

## Rules that avoid problems

- **Do not keep anything about a platform, an instance or a browser in a variable at the top of a file.** All the pages share the same code, so
  that variable is shared too. Use the parameters: `fopName`, `options` and `instance`.

  ```javascript
  let color;                                      // wrong: the last page that was opened decides for all the others
  export function getScoreboardData(fopName, options) { color = options.backgroundColor; … }
  ```

- **Return only what the page shows.** What is returned is sent to each browser at each change. It can be read by anyone who can open the page, so never
  return `instance` or a password.
- **Never write in the plugin code.** An update replaces the folder of the plugin. The saved settings and the uploaded files are elsewhere, in the settings folder of
  the instance: see [Instances and settings](instances.md#where-the-files-are).
- **Use options instead of values in the code** for what may be different at the next competition: colors, sizes, number of athletes.
- **Import only what will be there.** A plugin can import its own files, `$lib/...` from Tracker, `@owlcms/tracker-core`, and the libraries that are
  delivered with Tracker: `adm-zip`, `exceljs`, `json5`, `mustache`, `obs-websocket-js`, `ws`. In a page, import only from the plugin, `svelte` and `$lib/`, but never
  `$lib/server/`. Do not import from `src/plugins/`: that folder does not exist in an installed Tracker.
- **Share code between your plugins** by putting them in the same folder: `plugins/our-club/lib/` can be used by `plugins/our-club/overlay/` and
  `plugins/our-club/ranking/`.

How Tracker itself works, with its events and caches, is described in the [internal architecture](https://github.com/owlcms/tracker/blob/main/docs-extra/development/architecture.md). It is not needed to write a plugin.
