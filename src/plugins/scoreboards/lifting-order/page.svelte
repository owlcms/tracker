<script>
	/**
	 * Lifting Order Scoreboard
	 * Uses shared StandardScoreboard component
	 */
	import StandardScoreboard from '$lib/components/StandardScoreboard.svelte';
	
	export let data = {};
	export let options = {};
</script>

<StandardScoreboard {data} {options} />
