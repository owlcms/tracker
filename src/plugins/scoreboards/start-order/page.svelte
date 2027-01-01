<script>
	/**
	 * Session Results Scoreboard
	 * The component for the style is shared with the other standard scoreboards
	 */
	import StyledScoreboard from '$lib/components/StyledScoreboard.svelte';
	
	export let data = {};
	export let options = {};
</script>

<StyledScoreboard {data} {options} />
