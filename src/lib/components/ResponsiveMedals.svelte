<script>
	/** The medals in the Mobile-Responsive theme: the medalists of the medals board of OWLCMS, in the grid of the other scoreboards. */
	import { medalRows } from '$lib/responsive-board.js';
	import AthletesGrid from './AthletesGrid.svelte';
	import ResponsivePage from './ResponsivePage.svelte';

	export let data = {};

	$: board = data.board?.properties || {};
	$: rows = medalRows(board.medalCategories);
	$: gridData = {
		forMedals: true,
		displaySettings: {
			hasMedalRank: true,
			showLiftRanks: board.showLiftRanks,
			showMedalScore: board.showMedalScore,
			showMedalKgTop: board.showMedalKgTop,
			showMedalKgUp: board.showMedalKgUp,
			medalScoringName: board.medalScoringName,
			// as the board of OWLCMS
			showAge: board.showMedalScore
		}
	};
</script>

<ResponsivePage {data} title={board.displayTitle} description={board.groupDescription} message={data.board ? '' : data.message || ''}>
	{#if rows.length > 0}
		<div class="medals" style="--template-rows: repeat({rows.length}, minmax(10px, auto)) 1fr">
			<AthletesGrid allAthletes={rows} headers={data.headers || {}} data={gridData} />
		</div>
	{/if}
</ResponsivePage>

<style>
	.medals {
		flex: 1 0 auto;
		display: flex;
		flex-direction: column;
	}
</style>
