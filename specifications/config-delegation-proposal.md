# Plugin-Owned Configuration Entry Page Proposal

## Goal

Let a built-in plugin own its configuration workflow. The home page launches the plugin's entry page; that page edits plugin options and displays the plugin's in-page views.

For the WiseEyes example, the flow is:

```text
Tracker home → WiseEyes entry page → Streaming | BackWall | RoomTV (in-page views)
```

The plugin still declares option names, types, labels, and code defaults in `config.js`. Saved default values continue to use the existing `config-override.json5` mechanism.

## Proposed plugin layout

```text
src/plugins/video/wiseeyes/
├── config.js
├── page-entry.svelte
├── views/
│   ├── page-Streaming.svelte
│   ├── page-BackWall.svelte
│   └── page-RoomTV.svelte
└── helpers.client.ts
```

The entry page uses a client-side glob to discover view components. These are in-page views, not server routes, so they do not need `config.pages` entries or route keys.

## `config.js`

The plugin's main route is its entry route. `entryPage` is a proposed explicit setting for the entry component and the description shown on the home page. The registry can translate `entryPage.component` to the existing `pageComponent` route field. The three views are discovered by the entry component's glob, so they are not listed in `config.js`.

```js
export default {
	name: 'WiseEyes',
	description: 'Configure and launch WiseEyes displays.',
	category: 'video',
	order: 100,
	standalone: true,
	fopRequired: false,

	// Proposed: the plugin's own route (for example, /wiseeyes) is the
	// home-page launch target and renders this component. The description is
	// shown on the home-page card and on the entry page.
	entryPage: {
		component: 'page-entry.svelte',
		description: 'Configure the OWLCMS connection, then choose Streaming, BackWall, or RoomTV.'
	},

	// The option schema is shared by the entry page and registered child pages.
	options: [
		{
			key: 'owlcmsUrl',
			label: 'OWLCMS URL',
			type: 'text',
			default: 'http://localhost:8080',
			group: 'connection',
			groupLabel: 'Connection',
			description: 'URL of the OWLCMS server.'
		}
	],
};
```

The plugin's folder name supplies the root route key (`wiseeyes`). The registry already registers the root plugin. The proposed registry change is to use `entryPage.component` for the root route component and use `entryPage.description` when building the home-page metadata. There is no `pages` array: the view components are loaded within this route.

## `page-entry.svelte`

The generic dynamic route passes `config`, resolved `options`, and `scoreboardType` to the selected page component. `config.options` describes the fields; `options` contains their current values after defaults and URL overrides have been applied.

The entry component owns a draft copy. It can render the fields using their declared types, save defaults through the existing `saveOptions` action, and pass the current draft to whichever in-page view is selected.

```svelte
<script>
	import { normalizeWiseEyesOptions } from './helpers.client';

	export let data = {};
	export let config = {};
	export let options = {};
	export let scoreboardType = '';

	const viewModules = import.meta.glob('./views/page-*.svelte');
	const views = Object.keys(viewModules).map((path) => ({
		path,
		label: getViewLabel(path)
	}));

	let draft = {};
	$: effectiveOptions = normalizeWiseEyesOptions(draft);
	let ActiveView = null;
	let activeViewLabel = '';
	let saveMessage = '';
	let saving = false;

	// Initialize from the values resolved by the server. This includes saved
	// defaults and any values supplied in the entry page URL.
	$: draft = { ...options };

	function getViewLabel(path) {
		return path.split('/').pop().replace(/^page-/, '').replace(/\.svelte$/, '');
	}

	async function selectView(view) {
		const module = await viewModules[view.path]();
		ActiveView = module.default;
		activeViewLabel = view.label;
	}

	async function saveDefaults() {
		saving = true;
		saveMessage = '';
		try {
			const params = new URLSearchParams({
				plugin: scoreboardType,
				action: 'saveOptions'
			});
			const response = await fetch(`/api/plugin-action?${params}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(draft)
			});
			const result = await response.json();
			if (!response.ok || !result.success) {
				throw new Error(result.message || result.error || 'Could not save defaults.');
			}
			saveMessage = 'Defaults saved.';
		} catch (error) {
			saveMessage = error.message;
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>{config.name || 'WiseEyes'} — Configuration</title>
</svelte:head>

<main class="wiseeyes-entry">
	<h1>{config.name || 'WiseEyes'}</h1>
	<p>{config.entryPage?.description || config.description}</p>

	<section aria-labelledby="wiseeyes-options-title">
		<h2 id="wiseeyes-options-title">Configuration</h2>
		{#each config.options || [] as option (option.key)}
			<div class="field">
				<label for={`wiseeyes-${option.key}`}>{option.label}</label>

				{#if option.type === 'select'}
					<select id={`wiseeyes-${option.key}`} bind:value={draft[option.key]}>
						{#each option.options || [] as choice}
							<option value={choice}>{choice}</option>
						{/each}
					</select>
				{:else if option.type === 'boolean'}
					<input
						id={`wiseeyes-${option.key}`}
						type="checkbox"
						bind:checked={draft[option.key]}
					/>
				{:else}
					<input
						id={`wiseeyes-${option.key}`}
						type={option.type === 'number' ? 'number' : 'text'}
						bind:value={draft[option.key]}
						min={option.min}
						max={option.max}
					/>
				{/if}

				{#if option.description}
					<p class="field-help">{option.description}</p>
				{/if}
			</div>
		{/each}

		<button type="button" on:click={saveDefaults} disabled={saving}>
			{saving ? 'Saving…' : 'Save as Defaults'}
		</button>
		{#if saveMessage}<p role="status">{saveMessage}</p>{/if}
	</section>

	<nav aria-label="WiseEyes views">
		<h2>Choose a display</h2>
		{#each views as view (view.path)}
			<button type="button" on:click={() => selectView(view)}>
				{view.label}
			</button>
		{/each}
	</nav>

	{#if ActiveView}
		<section aria-label={activeViewLabel}>
			<svelte:component this={ActiveView} data={data} options={effectiveOptions} config={config} />
		</section>
	{/if}
</main>
```

The example loads a selected view into the same page. The view receives the latest `draft` as its `options` prop. The helper module can normalize or derive presentation data from those values; it does not need to navigate to a separate route.

## `helpers.client.ts`

```ts
export interface WiseEyesOptions {
	owlcmsUrl: string;
	[key: string]: string | number | boolean | null | undefined;
}

export function normalizeWiseEyesOptions(
	options: Partial<WiseEyesOptions> = {}
): WiseEyesOptions {
	return {
		...options,
		owlcmsUrl: String(options.owlcmsUrl || 'http://localhost:8080').trim()
	};
}

export function buildDisplaySourceUrl(
	options: WiseEyesOptions,
	path: string
): string {
	const base = options.owlcmsUrl.trim();
	if (!base) return '';

	try {
		const url = new URL(base.endsWith('/') ? base : `${base}/`);
		url.pathname = `${url.pathname.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
		return url.toString();
	} catch {
		return '';
	}
}
```

The entry page and view components import the helper and pass it the current `options` object. Vite includes the helper in the client bundle. It does not access `window` or other browser globals.

A view can use the helper like this:

```svelte
<script>
	import { buildDisplaySourceUrl } from '../helpers.client';
	export let options = {};
	$: sourceUrl = buildDisplaySourceUrl(options, 'streaming');
</script>

{#if sourceUrl}
	<iframe title="Streaming" src={sourceUrl}></iframe>
{/if}
```

## Option and default flow

1. `config.js` declares the option schema and code defaults.
2. At registry initialization, `config-override.json5` can replace only declared option defaults. The override file does not add option definitions or UI.
3. The dynamic route's loader builds `options` from those defaults and URL overrides, then passes `config` and `options` to the selected Svelte component.
4. `page-entry.svelte` edits a local `draft` initialized from `options`.
5. “Save as Defaults” posts the draft to `/api/plugin-action?plugin=wiseeyes&action=saveOptions`. The generic action writes declared keys to the plugin's JSON5 override and reloads its registry entry.
6. Selecting Streaming, BackWall, or RoomTV loads that view in the entry page and passes the current draft as its `options` prop. No query-string propagation is needed because the view remains in the same route.

The selected view gets the current draft directly as a component prop, so values do not need to be encoded in a URL. Password defaults continue to use the existing encrypted `config-override.json5` handling.

## Required integration changes

The proposal builds on existing mechanisms, but the home-page delegation needs small changes:

1. **Root component selection:** teach the registry/route metadata to map `entryPage.component` to the root route's existing `pageComponent` field. The root plugin route itself is already registered from the plugin folder/config.
2. **Home launch behavior:** when a plugin declares `entryPage`, the home page's main launch button opens the root plugin route and shows `entryPage.description` on the card. It should not open the generic options modal for that plugin. The plugin's `options` remain in config and are still passed to the entry page and server helpers.
3. **Entry-only loading:** if the entry page is only a configuration hub, add a config flag so the dynamic route can skip the plugin data helper and automatic SSE/API loop for that route. A selected view that needs live data can opt into the appropriate data/SSE behavior or receive shared data from the entry route.
4. **Client component bundling:** the entry component's `import.meta.glob('./views/page-*.svelte')` discovers the bundled view components at build time. Adding a view file does not require server route registration or a config list.

The home page can receive the root plugin's entry-page metadata from its existing server loader. It does not need to import or render the plugin component itself.

## Current support versus proposal

Already supported:

- Plugin option definitions in `config.js`.
- Saved default overrides in `config-override.json5`.
- Dynamic loading of bundled `page*.svelte` components.
- Passing `config`, resolved `options`, and `scoreboardType` to the selected page component.
- Generic `saveOptions` action for persisting declared option defaults.

Proposed work:

- `entryPage` metadata, including its home-page description, and root component mapping.
- Home-page behavior that launches the entry page and suppresses its own options dialog.
- Optional skip-data/SSE behavior for the configuration-only entry route.
- The WiseEyes Svelte entry component, in-page view glob, and TypeScript helper shown above.
