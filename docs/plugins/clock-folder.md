# What Is in the Clock

This page shows what Claude wrote for [the clock](clock.md). There is nothing to open or to change: it is to know what to expect, and to find the words to use
when you ask for something else.

This is the clock that Claude made from the requests of that page. It is also in the [samples](https://github.com/owlcms/tracker/tree/main/docs/examples/clock). Claude does not always
write the same thing: some names, texts or default values can be different in yours.

## The folder

The plugin is one folder, with three text files:

```
tracker/
  plugins/
    clock/                     the name of the folder is the address of the page: /clock
      config.js                what the plugin is, and its settings
      helpers.data.js          gets the time from OWLCMS
      page.svelte              shows it on the screen
```

Each file has one role:

```
config.js            ──►  the card on the Plug-ins page, and its settings
helpers.data.js      ──►  the data: which clock, and how much time is left
page.svelte          ──►  the screen: the digits, with the font and the colors that were chosen
```

When you ask for a new setting, Claude changes `config.js`, and `page.svelte` to use it. When you ask to show something more, such as the name of the
athlete, it changes `helpers.data.js` and `page.svelte`.

## Where the saved settings are

The folder above is the **plugin code**, which Claude writes. Your **saved settings** are elsewhere, in `settings`, next to `plugins`. Tracker never writes them in the
plugin code. The settings folder is created the first time that you save:

```
tracker/
  plugins/
    clock/                     plugin code, written by Claude
  settings/
    clock/                     saved settings
      default/
        config-override.json5  written by Tracker, when you save
```

It has the value of each setting. For the settings of the platforms, here the colors, there is a section for each platform, with what is different from the
default: it is empty, `{}`, when nothing is. Here, the digits of platform A have the default color, so only its background is there:

```json
{
  "options": [
    { "key": "digitColor", "default": "#ffff00", "perPlatform": true },
    { "key": "backgroundColor", "default": "#000000", "perPlatform": true },
    { "key": "fontName", "default": "Consolas" },
    { "key": "digitSize", "default": 45 }
  ],
  "platforms": {
    "A": {
      "backgroundColor": "#1e3a8a"
    },
    "B": {
      "digitColor": "#ffffff",
      "backgroundColor": "#7f1d1d"
    }
  }
}
```

So Claude can change the plugin, and your settings stay. For the same reason, changing `default` in `config.js` has no effect on a setting that is already
in this file: change it on the **Plug-ins** page.

## `config.js`

This is the whole file:

```javascript
export default {
	name: 'Clock',
	description: 'Full-screen clock of the platform: the time of the athlete, or the time of the break.',
	category: 'attempt-information',
	order: 40,

	// each platform has its own page: /clock?fop=A
	fopRequired: true,

	// the colors are set for each platform (cogwheel of the platform); the other options are the same for all
	options: [
		{ key: 'digitColor', label: 'Digits', type: 'color', default: '#ffff00', perPlatform: true, description: 'Color of the digits' },
		{ key: 'backgroundColor', label: 'Background', type: 'color', default: '#000000', perPlatform: true, description: 'Color of the screen behind the digits' },
		{
			key: 'fontName',
			label: 'Font',
			type: 'select',
			options: ['Courier New', 'Consolas', 'Lucida Console', 'Cascadia Mono', 'Menlo', 'Monaco', 'Andale Mono', 'Courier'],
			choiceLabels: {
				'Courier New': 'Courier New (Windows and macOS)',
				Consolas: 'Consolas (Windows)',
				'Lucida Console': 'Lucida Console (Windows)',
				'Cascadia Mono': 'Cascadia Mono (Windows 11)',
				Menlo: 'Menlo (macOS)',
				Monaco: 'Monaco (macOS)',
				'Andale Mono': 'Andale Mono (macOS)',
				Courier: 'Courier (macOS)'
			},
			default: 'Courier New',
			description: 'Fixed-width font of the digits. A computer that does not have it uses another fixed-width font.'
		},
		{
			key: 'digitSize',
			label: 'Size (% of the screen height)',
			type: 'number',
			min: 5,
			max: 100,
			default: 60,
			description: 'Size of the digits, as a percentage of the height of the screen'
		}
	]
};
```

### The card

The first part describes the card on the **Plug-ins** page:

```javascript
	name: 'Clock',
	description: 'Full-screen clock of the platform: the time of the athlete, or the time of the break.',
	category: 'attempt-information',
	order: 40,

	// each platform has its own page: /clock?fop=A
	fopRequired: true,
```

| Line | What it does |
|---|---|
| `name` | the title of the card |
| `description` | the text under the title |
| `category` | the section that has the card, here **Attempt Information** |
| `order` | the position of the card in the section: the smallest numbers are first |
| `fopRequired: true` | each platform has its own page, so the card has the list of the platforms. *FOP*, field of play, is the name of a platform in the code. With `false`, there is one page for the whole competition, and a single **Open** button. |

The lines that start with `//` are comments, for the people who read the file. Tracker ignores them.

### A setting

`options` is the list of the settings. Each one is between `{` and `}`, and becomes a field that the user can fill:

```javascript
		{
			key: 'digitSize',
			label: 'Size (% of the screen height)',
			type: 'number',
			min: 5,
			max: 100,
			default: 60,
			description: 'Size of the digits, as a percentage of the height of the screen'
		}
```

| Line | What it does |
|---|---|
| `key` | the name of the setting in the code. `page.svelte` uses it as `options.digitSize`. |
| `label` | the name of the field |
| `type` | the kind of field: `number`, `select` for a list, `color` for a color picker, `boolean` for a checkbox, `text` |
| `min`, `max` | the smallest and the largest number accepted |
| `options` | for a `select`, such as the font: the choices of the list |
| `choiceLabels` | for a `select`: what the list shows for each choice, such as "Menlo (macOS)" for `Menlo` |
| `default` | the value until the user saves another one |
| `description` | the help under the field |

Tracker makes the field, saves the value and gives it to the page. The plugin has no code for this.

### For all the platforms, or for each platform

The colors have one more word, `perPlatform: true`:

```javascript
		{ key: 'digitColor', label: 'Digits', type: 'color', default: '#ffff00', perPlatform: true, description: 'Color of the digits' },
		{ key: 'backgroundColor', label: 'Background', type: 'color', default: '#000000', perPlatform: true, description: 'Color of the screen behind the digits' },
```

This is what puts a setting behind the cogwheel of each platform, instead of the **Settings** button:

```
Clock                                                   name
Full-screen clock of the platform: the time of …        description
[⚙ Settings]                                            fontName, digitSize

SELECT PLATFORM                                         fopRequired: true
[ Platform A                                ]  [⚙]      digitColor, backgroundColor: perPlatform: true
[ Platform B                                ]  [⚙]      digitColor, backgroundColor: perPlatform: true
```

If a setting is in the wrong place, tell Claude which one it must be: "the size must be a setting of each platform".

## `helpers.data.js`

This file runs on the computer that has OWLCMS. The part that matters is one function:

```javascript
export function getScoreboardData(fopName) {
	const fopUpdate = competitionHub.getFopUpdate({ fopName });
	if (!fopUpdate) {
		return { timer: null, breakTimer: null, displayMode: 'none' };
	}
	const { timer, breakTimer, displayMode } = extractTimerAndDecisionState(fopUpdate);
	return { timer, breakTimer, displayMode };
}
```

It receives the name of the platform, and returns what the page needs:

- `timer`: the clock of the athlete;
- `breakTimer`: the clock of the break;
- `displayMode`: which one to show.

If OWLCMS has not sent anything yet, it returns empty values. Tracker then keeps the three up to date when a clock starts or stops.

## `page.svelte`

This file runs in the browser that shows the clock. It receives `data`, which is what the function above returned, and `options`, which has the values of the
settings for this platform. It chooses the clock to show:

```javascript
	// the break clock during a break, the athlete clock while lifting, nothing between sessions
	$: clock =
		data.displayMode === 'break'
			? data.breakTimer
			: data.displayMode === 'athlete' || data.displayMode === 'decision'
				? data.timer
				: null;
```

Then it prepares the font, with others in case the computer does not have the one that was chosen:

```javascript
	// the chosen font, then the fixed-width fonts of Windows and macOS, then the one of the browser
	$: fontFamily = `'${options.fontName}', Consolas, Menlo, 'Courier New', monospace`;
```

and shows the clock with the settings:

```svelte
<div class="screen" style:background-color={options.backgroundColor}>
	{#if clock}
		<div class="clock" style:--clock-font={fontFamily} style:--timer-font-size="{options.digitSize}vh">
			<CountdownTimer timerData={clock} color={options.digitColor} warningColor={options.digitColor} />
		</div>
	{/if}
</div>
```

`CountdownTimer` is the countdown that the standard scoreboards use. The rest of the file puts the digits in the middle of the screen.

## Next

[Your next plugin](ai-agents.md): what to say to Claude to make one of your own.
