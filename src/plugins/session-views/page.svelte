<script>
	/**
	 * All the views are loaded, each in its frame, and only one is visible: there is nothing to wait for when it changes.
	 * Those of the tracker use the live connection of this page: see sse-client.js.
	 */
	import { page } from '$app/stores';
	import { pageTranslator } from '$lib/page-texts.js';
	import { isNoExpiryEnabled } from '$lib/sse-client.js';
	import Celebration from './Celebration.svelte';
	import { TEXTS } from './texts.js';
	import { withoutExpiry } from './views.js';

	export let data = {};
	// they come with the page, and not with the updates
	$: t = pageTranslator('Tracker.SessionViews.', TEXTS, $page.data.texts);
	// the pages in the frames expire by themselves, unless this one never does
	$: addresses = isNoExpiryEnabled($page.url.searchParams, $page.data.options) ? withoutExpiry(data.addresses) : data.addresses || {};
</script>

<svelte:head>
	{#if data.video}
		<!-- what is behind the page, such as a video in OBS, is seen -->
		<style>html, body { background: transparent !important; }</style>
	{/if}
</svelte:head>

{#each Object.entries(addresses) as [view, address] (view)}
	<iframe class:visible={view === data.view} class:video={data.video} src={address} title={view} aria-hidden={view !== data.view}></iframe>
{/each}
<Celebration celebration={data.celebration} muted={data.celebrationMuted} transparent={data.video} />
{#if !addresses.scoreboard}
	<div class="configuration-error">{t('NoScoreboard')}</div>
{/if}

<style>
	:global(html),
	:global(body) {
		margin: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: #000;
	}

	iframe,
	.configuration-error {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	iframe {
		border: 0;
		background: #000;
		visibility: hidden;
	}

	iframe.video {
		background: transparent;
	}

	iframe.visible {
		visibility: visible;
	}

	.configuration-error {
		z-index: -1;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		padding: 2rem;
		background: #151515;
		color: #fff;
		font: 600 1.25rem/1.4 ui-sans-serif, sans-serif;
		text-align: center;
	}
</style>
