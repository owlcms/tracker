<script>
	import ThemedScoreboard from '$lib/components/ThemedScoreboard.svelte';

	export let data = {};
	export let options = {};

	const responsive = () => import('$lib/components/ResponsiveMedals.svelte');
</script>

<ThemedScoreboard {data} {options} {responsive} />
