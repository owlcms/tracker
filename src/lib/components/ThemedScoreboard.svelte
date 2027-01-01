<script>
	/**
	 * A standard scoreboard in its style. Only the component of the theme is loaded, so that the style sheets of one theme are
	 * never on the page of another.
	 */
	import { isBoardTheme } from '$lib/scoreboard-themes.js';

	export let data = {};
	export let options = {};

	$: owlcmsTheme = isBoardTheme(options.theme);
	$: component = owlcmsTheme ? import('./OwlcmsScoreboard.svelte') : import('./StandardScoreboard.svelte');
</script>

{#await component then { default: Scoreboard }}
	<Scoreboard {data} {options} />
{/await}
