<script>
	/** The page of a scoreboard of the Mobile-Responsive theme that is not about the current athlete: a title, and what is under it. */
	import InactivityOverlay from './InactivityOverlay.svelte';

	export let data = {};
	export let title = '';
	export let description = '';
	/** what to say when there is nothing to show */
	export let message = '';
</script>

<svelte:head>
	<title>{title || data.scoreboardName || ''} - {data.competition?.name || 'OWLCMS'}</title>
</svelte:head>

<div class="responsive-page">
	{#if title}
		<header>
			<span class="title">{title}</span>
			<span class="description">{description}</span>
			<span class="competition">{data.board?.properties.competitionName || ''}</span>
		</header>
	{/if}
	<main>
		{#if message}
			<div class="waiting">{message}</div>
		{:else}
			<slot />
		{/if}
	</main>
</div>

<InactivityOverlay {data} />

<style>
	:global(body) {
		margin: 0;
		padding: 0;
		background: #000;
		color: #fff;
		font-family: Arial, sans-serif;
		overflow: hidden;
	}

	.responsive-page {
		width: 100vw;
		height: 100vh;
		height: 100dvh;
		background: #000;
		color: #fff;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	/* as the bar of the current athlete on the other scoreboards */
	header {
		display: flex;
		align-items: baseline;
		gap: 1rem;
		padding: 0.75rem 1.5rem;
		border-bottom: 0.125rem solid #333;
		white-space: nowrap;
	}

	.title {
		font-size: 1.5rem;
		font-weight: bold;
	}

	.description {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 1.2rem;
		font-weight: 600;
		color: #cbd5f5;
	}

	.competition {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 1.1rem;
		color: #ccc;
	}

	main {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
		padding: 8px;
	}

	.waiting {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		font-size: 1.5rem;
		text-align: center;
		color: #888;
	}

	@media (max-width: 960px) and (orientation: landscape), (max-width: 767px) and (orientation: portrait) {
		header {
			gap: 0.5rem;
			padding: 0.35rem 0.5rem;
		}

		.title {
			font-size: 1rem;
		}

		.description {
			font-size: 0.85rem;
		}

		.competition {
			font-size: 0.75rem;
		}

		main {
			padding: 4px;
		}

		.waiting {
			font-size: 1.2rem;
		}
	}

	/* no room for three texts */
	@media (max-width: 767px) and (orientation: portrait) {
		.competition {
			display: none;
		}
	}
</style>
