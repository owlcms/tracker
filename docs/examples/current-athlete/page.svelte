<script>
	export let data;
	export let options;
</script>

{#if data.athlete}
	<div class="banner" style:background-color={options.backgroundColor}>
		<div class="name">{data.athlete.name}</div>
		<div class="team">{data.athlete.team}</div>
	</div>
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
		font-family: Arial, Helvetica, sans-serif;
	}

	.name {
		font-size: 5vh;
		font-weight: bold;
	}

	.team {
		font-size: 3vh;
	}
</style>
