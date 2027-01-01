<script>
	/**
	 * Session Results Scoreboard
	 * The component for the theme is shared with the other standard scoreboards
	 */
	import ThemedScoreboard from '$lib/components/ThemedScoreboard.svelte';
	
	export let data = {};
	export let options = {};
</script>

<ThemedScoreboard {data} {options} />
