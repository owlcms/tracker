<script>
	/**
	 * A standard scoreboard in its style. Only the component of the theme is loaded, so that the style sheets of one theme are
	 * never on the page of another.
	 */
	import { hasOwlcmsBoard } from '$lib/scoreboard-themes.js';

	export let data = {};
	export let options = {};
	/** the component for the theme that adapts to the screen */
	export let responsive = () => import('./StandardScoreboard.svelte');

	$: owlcmsTheme = hasOwlcmsBoard(options);
	$: component = owlcmsTheme ? import('./OwlcmsScoreboard.svelte') : responsive();
</script>

{#await component then { default: Scoreboard }}
	<Scoreboard {data} {options} />
{/await}
