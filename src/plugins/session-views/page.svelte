<script>
	/**
	 * All the views are loaded, each in its frame, and only one is visible: there is nothing to wait for when it changes.
	 */
	import { page } from '$app/stores';
	import { pageTranslator } from '$lib/page-texts.js';
	import { TEXTS } from './texts.js';

	export let data = {};
	// they come with the page, and not with the updates
	$: t = pageTranslator('Tracker.SessionViews.', TEXTS, $page.data.texts);
	$: addresses = data.addresses || {};
</script>

{#each Object.entries(addresses) as [view, address] (view)}
	<iframe class:visible={view === data.view} src={address} title={view} aria-hidden={view !== data.view}></iframe>
{/each}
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
