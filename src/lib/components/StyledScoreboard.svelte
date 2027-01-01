<script>
	/**
	 * A standard scoreboard in its style. Only the component of the style is loaded, so that the style sheets of one style are
	 * never on the page of another.
	 */
	import { isOwlcmsStyle } from '$lib/scoreboard-styles.js';

	export let data = {};
	export let options = {};

	$: owlcmsStyle = isOwlcmsStyle(options.style);
	$: component = owlcmsStyle ? import('./OwlcmsScoreboard.svelte') : import('./StandardScoreboard.svelte');
</script>

{#await component then { default: Scoreboard }}
	<Scoreboard {data} {options} />
{/await}
