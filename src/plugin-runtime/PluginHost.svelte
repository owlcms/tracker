<svelte:options runes={true} />
<script>
	let { Component, initial } = $props();
	let current = $state.raw(initial);
	export function update(next) { current = next; }
</script>
<Component {...current} />
