<!-- The page of a drop-in plugin. It runs with the copy of Svelte in /plugin-runtime, not with the one of this page. -->
<script>
	import { onMount, onDestroy } from 'svelte';

	export let url;
	export let props;

	let target;
	let plugin = null;
	let error = null;

	// complete addresses, that Vite leaves alone in development mode
	const load = (address) => import(/* @vite-ignore */ new URL(address, location.origin).href);

	onMount(async () => {
		try {
			const [host, page] = await Promise.all([load('/plugin-runtime/host.js'), load(url)]);
			plugin = host.mountPlugin(page.default, target, props);
		} catch (loadError) {
			console.error('[DropinPage]', loadError);
			error = loadError;
		}
	});

	$: plugin?.update(props);
	onDestroy(() => plugin?.destroy());
</script>

<div bind:this={target} style="display: contents"></div>
{#if error}
	<h1>Error Loading Scoreboard</h1>
	<p>{error.message}</p>
{/if}
