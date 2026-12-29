<script>
	import CountdownTimer from '$lib/components/CountdownTimer.svelte';

	export let data;
	export let options;

	// the break clock during a break, the athlete clock while lifting, nothing between sessions
	$: clock =
		data.displayMode === 'break'
			? data.breakTimer
			: data.displayMode === 'athlete' || data.displayMode === 'decision'
				? data.timer
				: null;

	// the chosen font, then the fixed-width fonts of Windows and macOS, then the one of the browser
	$: fontFamily = `'${options.fontName}', Consolas, Menlo, 'Courier New', monospace`;
</script>

<div class="screen" style:background-color={options.backgroundColor}>
	{#if clock}
		<div class="clock" style:--clock-font={fontFamily} style:--timer-font-size="{options.digitSize}vh">
			<CountdownTimer timerData={clock} color={options.digitColor} warningColor={options.digitColor} />
		</div>
	{/if}
</div>

<style>
	:global(body) {
		margin: 0;
	}

	.screen {
		position: fixed;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.clock {
		font-weight: bold;
	}

	/* the timer component has a font of its own: replace it */
	.clock :global(.timer-display) {
		font-family: var(--clock-font);
	}
</style>
