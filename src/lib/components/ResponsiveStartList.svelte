<script>
	/** The start list in the Mobile-Responsive theme: the athletes of the start list of OWLCMS, with the look of the other scoreboards. */
	import { flagOf } from '$lib/responsive-board.js';
	import ResponsivePage from './ResponsivePage.svelte';

	export let data = {};

	$: board = data.board?.properties || {};
	// the texts of the board, some of which have HTML entities
	$: texts = board.t || {};
	$: noSession = data.attemptBarClass === 'hide-because-null-session';
	$: message = !data.board ? data.message || '' : noSession ? data.headers?.waitingNextSession || '' : '';
</script>

<ResponsivePage {data} title={texts.StartList} description={board.groupDescription} {message}>
	<table class:with-body-weight={board.showBodyWeight}>
		<thead>
			<tr>
				<th class="start">{@html texts.Start || ''}</th>
				<th class="name">{@html texts.Name || ''}</th>
				<th class="category">{@html texts.Category || ''}</th>
				<th class="birth">{@html (board.showMedalScore ? texts.Age : texts.Birth) || ''}</th>
				{#if board.showBodyWeight}<th class="body-weight">{@html texts.BodyWeight || ''}</th>{/if}
				<th class="team">{@html texts.Team || ''}</th>
				<th class="entry">{@html texts.EntryTotal || ''}</th>
			</tr>
		</thead>
		<tbody>
			{#each (board.athletes || []).slice(board.athletes?.[0]?.isSpacer ? 1 : 0) as athlete}
				{#if athlete.isSpacer}
					<tr class="spacer" aria-hidden="true"><td colspan={board.showBodyWeight ? 7 : 6}></td></tr>
				{:else}
					<tr>
						<td class="start">{athlete.startNumber}</td>
						<td class="name">{athlete.fullName}</td>
						<td class="category">{athlete.category}</td>
						<td class="birth">{board.showMedalScore ? athlete.age : athlete.yearOfBirth}</td>
						{#if board.showBodyWeight}<td class="body-weight">{athlete.bodyWeight}</td>{/if}
						<td class="team">
							{#if flagOf(athlete.flagURL)}<img src={flagOf(athlete.flagURL)} alt="" />{/if}
							<span>{athlete.teamName}</span>
						</td>
						<td class="entry">{athlete.entryTotal}</td>
					</tr>
				{/if}
			{/each}
		</tbody>
	</table>
</ResponsivePage>

<style>
	/* the sizes and the colors are those of AthletesGrid.svelte */
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 1.1rem;
		line-height: 1.05;
	}

	th,
	td {
		padding: 0.375rem 1ch;
		border: 1px solid #444;
		background: #1a1a1a;
		text-align: center;
		white-space: nowrap;
	}

	th {
		position: sticky;
		top: 0;
		border-color: #555;
		background: #3a3a3a;
	}

	td.name,
	td.team {
		text-align: left;
	}

	/* the names take the room that is left, and are cut only when there is none */
	td.name {
		width: 50%;
		max-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	td.team {
		width: 30%;
		max-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	td.start {
		font-weight: bold;
		color: #fbbf24;
	}

	td.entry {
		background: #2a2a2a;
		font-weight: bold;
	}

	img {
		height: 1.2rem;
		max-width: 2rem;
		margin-right: 0.35rem;
		object-fit: contain;
		vertical-align: middle;
		filter: drop-shadow(0 0 0.5px white) drop-shadow(0 0 0.5px white);
	}

	.spacer td {
		height: 10px;
		padding: 0;
		border: none;
		background: #000;
	}

	@media (max-width: 1024px) and (orientation: portrait) {
		table {
			font-size: 1rem;
		}

		.birth,
		.body-weight {
			display: none;
		}
	}

	@media (max-width: 960px) and (orientation: landscape) {
		table {
			font-size: 0.8rem;
		}

		th,
		td {
			padding: 0.2rem 0.6ch;
		}
	}

	/* phones held upright: the flag says which team it is, and its name is cut when it is long */
	@media (max-width: 767px) and (orientation: portrait) {
		table {
			font-size: 0.75rem;
		}

		th,
		td {
			padding: 0.3rem 0.5ch;
		}

		th {
			font-size: 0.65rem;
			white-space: normal;
		}

		td.name {
			width: 55%;
		}

		td.team {
			width: 25%;
		}
	}
</style>
