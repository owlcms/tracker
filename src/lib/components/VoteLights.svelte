<script>
	/**
	 * Referee or jury lights: "empty", "voted" (hidden until all have voted), "white" or "red".
	 * Referees are rectangles and jurors circles, as on the OWLCMS decision element; the size comes from --light-size.
	 */
	export let cells = [];
	export let shape = 'circle'; // 'circle' | 'rect'
	export let marks = false; // a check or a cross in the white and red lights

	const known = new Set(['white', 'red', 'voted']);
</script>

{#if cells.length}
	<div class="vote-lights {shape}">
		{#each cells as cell}
			<span class="light {known.has(cell) ? cell : 'empty'}">
				{#if marks && (cell === 'white' || cell === 'red')}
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
		border: 2px solid var(--light-border, rgba(255, 255, 255, 0.8));
		border-radius: 50%;
	}

	.rect .light {
		width: calc(var(--light-size, 1.5em) * 1.6);
		border-radius: 8%;
	}

	.light svg {
		display: block;
		width: 100%;
		height: 100%;
		fill: none;
		stroke: var(--light-mark, black);
		stroke-width: 2;
	}

	.light.empty {
		border-style: dashed;
		border-color: var(--light-empty-border, rgba(255, 255, 255, 0.4));
		background: transparent;
	}

	.light.voted {
		background: gray;
	}

	.light.white {
		background: white;
	}

	.light.red {
		background: var(--light-red, #e11d2a);
	}
</style>
