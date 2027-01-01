<script>
	import ThemedScoreboard from '$lib/components/ThemedScoreboard.svelte';

	export let data = {};
	export let options = {};
</script>

<ThemedScoreboard {data} {options} />
