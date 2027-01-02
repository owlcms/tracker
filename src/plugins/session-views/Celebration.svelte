<script>
	/** The celebration of a decision, over the scoreboard: played once, then gone. */
	import { onDestroy } from 'svelte';

	/** see celebration.js; null when there is no decision to celebrate */
	export let celebration = null;
	export let muted = true;
	/** on the video stream, the background of the theme is not shown behind */
	export let transparent = false;

	/** how long an animated picture lasts: as long as the decision */
	const PICTURE_MS = 5000;

	let shown = null;
	/** what was celebrated for the decision that is visible: it is played once */
	let played = null;
	let timer = null;

	// A record can be confirmed after the lights, and then replaces the good lift. It is never followed by a good lift.
	$: if (celebration && celebration.kind !== played && !(played === 'newRecord' && celebration.kind === 'goodLift')) show(celebration);
	$: if (!celebration) played = null;

	function show(next) {
		clearTimeout(timer);
		played = next.kind;
		shown = next;
		if (!next.video) timer = setTimeout(hide, PICTURE_MS);
	}

	function hide() {
		shown = null;
	}

	/** a browser can refuse to start a video that has sound: it is then played without */
	function play(video) {
		video.muted = muted;
		video.play().catch(() => {
			video.muted = true;
			video.play().catch(hide);
		});
	}

	onDestroy(() => clearTimeout(timer));
</script>

{#if shown}
	{#key shown.kind}
		<div class="celebration" style:background-image={!transparent && shown.background ? `url("${shown.background}")` : null}>
			{#if shown.video}
				<!-- svelte-ignore a11y_media_has_caption : a short animation without words -->
				<video src={shown.src} playsinline use:play on:ended={hide} on:error={hide}></video>
			{:else}
				<img src={shown.src} alt="" />
			{/if}
		</div>
	{/key}
{/if}

<style>
	.celebration {
		position: fixed;
		inset: 0;
		z-index: 1;
		background-size: cover;
		background-position: center;
	}

	video,
	img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
</style>
