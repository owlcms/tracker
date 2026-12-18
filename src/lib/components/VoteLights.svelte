<script>
	/**
	 * Referee or jury lights: "empty", "voted" (hidden until all have voted), "white" or "red".
	 * Referees are rectangles and jurors circles with a check or a cross, same style as the attempt board and the
	 * scoreboard bars (CurrentAttemptBar, DecisionBlockBar). --light-size is the height, --light-mark the mark colour,
	 * --light-radius the corners of the rectangles.
	 */
	export let cells = [];
	export let shape = 'circle'; // 'circle' | 'rect'

	const known = new Set(['white', 'red', 'voted']);
</script>

{#if cells.length}
	<div class="vote-lights {shape}">
		{#each cells as cell}
			<span class="light {known.has(cell) ? cell : 'empty'}">
				{#if shape === 'circle' && (cell === 'white' || cell === 'red')}
					<svg viewBox="0 0 16 16" aria-hidden="true">
						<path d={cell === 'white' ? 'M4 8.5l2.8 2.8L12 5.5' : 'M5 5l6 6M11 5l-6 6'} />
					</svg>
				{/if}
			</span>
		{/each}
	</div>
{/if}

<style>
	.vote-lights {
		display: flex;
		justify-content: space-evenly;
		align-items: center;
		gap: calc(var(--light-size, 1.5em) * 0.4);
	}

	.light {
		box-sizing: border-box;
		width: var(--light-size, 1.5em);
		height: var(--light-size, 1.5em);
		border: 1px solid white;
		border-radius: 50%;
	}

	.circle .light.empty {
		border-color: gray;
	}

	.rect .light {
		width: calc(var(--light-size, 1.5em) * 1.25);
		border-width: 2px;
		border-radius: var(--light-radius, 5%);
	}

	/* no fill: gray means "has voted" */
	.rect .light.empty {
		border-style: dashed;
	}

	.light svg {
		display: block;
		width: 100%;
		height: 100%;
		fill: none;
		stroke: var(--light-mark, black);
		stroke-width: 2;
	}

	.light.voted {
		background: gray;
	}

	.light.white {
		background: white;
	}

	.light.red {
		background: red;
	}
</style>
