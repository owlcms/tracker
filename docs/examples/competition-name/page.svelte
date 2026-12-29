<script>
	export let data;
	export let options;
</script>

{#if data.competitionName}
	<div class="banner" style:background-color={options.backgroundColor}>{data.competitionName}</div>
{/if}

<style>
	/* the video is seen around the banner */
	:global(body) {
		margin: 0;
		background: transparent;
	}

	.banner {
		position: fixed;
		left: 5vw;
		bottom: 6vh;
		max-width: 90vw;
		box-sizing: border-box;
		padding: 1.5vh 2vw;
		color: white;
		font: bold 5vh Arial, Helvetica, sans-serif;
	}
</style>
