# Two Sample Plugins

These two video overlays are complete plugins, and are as small as possible. Start from the one that is closest to what you want.

| | [`competition-name`](https://github.com/owlcms/tracker/tree/main/docs/examples/competition-name) | [`current-athlete`](https://github.com/owlcms/tracker/tree/main/docs/examples/current-athlete) |
|---|---|---|
| Shows | the name of the competition | the name and the team of the current athlete |
| Platform | none: the same page for the whole competition | one page for each platform |
| Address | `/competition-name` | `/current-athlete?fop=A` |
| Data from | the database of the competition | what is happening on the platform |
| Option | the background color | the background color |

## Try them

1. Copy the two folders from [`docs/examples`](https://github.com/owlcms/tracker/tree/main/docs/examples) to `plugins/` (see [Setting up](setup.md)):

   ```
   plugins/
     competition-name/
       config.js
       helpers.data.js
       page.svelte
     current-athlete/
       config.js
       helpers.data.js
       page.svelte
   ```

2. Reload the home page of Tracker. The two cards are in the **Video** section.
3. Click **Settings**, choose a background color, and click **Open**. **Save as Defaults** keeps the color for the next times.
4. To put one over a video, add its address as a browser source in OBS or vMix. The page is transparent around the banner.

## `competition-name`: no platform

**`config.js`** describes the plugin. `fopRequired: false` says that the page is not for a platform (FOP, *field of play*, is the
name of a platform in the code). The card has a single **Open** button.

```javascript
export default {
	name: 'Competition Name',
	description: 'Video overlay with the name of the competition.',
	category: 'video',

	// the same page is used for all the platforms
	fopRequired: false,

	options: [
		{ key: 'backgroundColor', label: 'Background', type: 'color', default: '#1e3a8a', description: 'Color behind the name' }
	]
};
```

The option is all that is needed for the color: Tracker shows a color picker, saves the choice, and gives it to the page.

**`helpers.data.js`** runs on the server. It gets the data, and returns what the page shows, and nothing else.

```javascript
import { competitionHub } from '$lib/server/competition-hub.js';

/** What the page shows. OWLCMS sends the competition with its database; there is none until it connects. */
export function getScoreboardData() {
	const competition = competitionHub.getDatabaseState()?.competition;
	return { competitionName: competition?.name ?? '' };
}
```

**`page.svelte`** runs in the browser. `data` is what `getScoreboardData` returned, and `options` has the values of the options.

```svelte
<script>
	export let data;
	export let options;
</script>

{#if data.competitionName}
	<div class="banner" style:background-color={options.backgroundColor}>{data.competitionName}</div>
{/if}
```

The rest of the file is the `<style>`, which makes the page transparent and places the banner.

## `current-athlete`: one page for each platform

There are only two differences.

**`config.js`** has `fopRequired: true`. This is also what is used when `fopRequired` is absent. The card has one **Open** button for each
platform, which adds `?fop=` and the name of the platform to the address.

**`helpers.data.js`** receives the name of the platform, and asks for the data of that platform:

```javascript
import { competitionHub } from '$lib/server/competition-hub.js';

/** What the page shows for one platform: the current athlete, or nothing during a break and between sessions. */
export function getScoreboardData(fopName) {
	const lifting = competitionHub.getFopUpdate({ fopName })?.mode === 'CURRENT_ATHLETE';
	const athlete = lifting ? competitionHub.getCurrentAthlete({ fopName }) : null;
	return { athlete: athlete && { name: athlete.fullName, team: athlete.teamName } };
}
```

There is nothing to write to follow the competition. When the current athlete changes, Tracker calls the function again, and gives the
new `data` to the page.

## Go further

- **Show the category too.** Return `category: athlete.category` from `getScoreboardData`, and show `data.athlete.category` in the page.
- **Add a text color.** Copy the option in `config.js` as `textColor`, and add `style:color={options.textColor}` in the page.
- **Keep several versions of the overlay, each with its color**, such as one for each competition or visual style. Add `instances: true` to the `config.js` of `competition-name`.
  The card now has a list and a **+** button. See [Instances and settings](instances.md).
- **Give each platform its own color.** Add `perPlatform: true` to the option of `current-athlete`. The sample
  [`clock`](clock.md) does this.
- **Add a logo that the user can upload.** See [Letting the user upload files](uploads.md).

Before you write a plugin of your own, read [How a plugin should be built](architecture.md).
