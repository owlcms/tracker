<script>
	import StyledScoreboard from '$lib/components/StyledScoreboard.svelte';

	export let data = {};
	export let options = {};
</script>

<StyledScoreboard {data} {options} />
