<script>
	/**
	 * Attempt Bar - replica of the OWLCMS current athlete display (CurrentAthlete.js, css/public/currentathlete.css).
	 * The board is computed on the server; a verdict replaces it until it expires.
	 */
	import { onDestroy } from 'svelte';
	import CountdownTimer from '$lib/components/CountdownTimer.svelte';
	import VoteLights from '$lib/components/VoteLights.svelte';
	import { createJuryReviewDisplay } from '$lib/jury-review-display.js';

	export let data = {};

	const juryReview = createJuryReviewDisplay();
	onDestroy(() => juryReview.stop());

	$: juryReview.set(data.reviewBoard, data.serverClockOffsetMs);
	$: board = $juryReview || data.board || { mode: 'WAIT' };
	$: labels = data.labels || {};
	$: mode = board.mode;

	const BREAK_MODES = new Set(['INTERRUPTION', 'INTRO_COUNTDOWN', 'LIFT_COUNTDOWN', 'CEREMONY', 'SESSION_DONE']);
	const COUNTDOWN_MODES = new Set(['INTRO_COUNTDOWN', 'LIFT_COUNTDOWN', 'LIFT_COUNTDOWN_CEREMONY']);
	const WEIGHT_MODES = new Set(['LIFT_COUNTDOWN', 'LIFT_COUNTDOWN_CEREMONY', 'CURRENT_ATHLETE']);

	$: isBreak = BREAK_MODES.has(mode);
	$: showDecisionBox = mode === 'CURRENT_ATHLETE' && board.showDecisions;
	// during a jury or challenge review the bottom row shows the status instead of the attempts
	$: reviewBarShown = Boolean(board.review && (board.juryLabel || board.verdictText));
	$: attemptsHidden = isBreak && mode !== 'SESSION_DONE';
	$: row = board.athlete;
</script>

<svelte:head>
	<title>{data.scoreboardName || 'Attempt Bar'} - {data.competition?.name || 'OWLCMS'}</title>
</svelte:head>

<div class="wrapper" class:bigTitle={mode === 'WAIT'}>
	{#if mode === 'WAIT'}
		<div class="waiting">
			<div class="nextGroup">{labels.waiting || ''}</div>
		</div>
	{:else}
		<div class="attemptBar">
			{#if !isBreak}
				<div class="startNumber"><span>{board.startNumber}</span></div>
			{/if}
			<div class="fullName ellipsis">{@html board.fullName}</div>
			{#if !isBreak}
				<div class="clubName ellipsis"><div class="clubNameEllipsis">{board.team}</div></div>
			{/if}
			<div class="attempt" style:visibility={attemptsHidden ? 'hidden' : 'visible'}><span>{@html board.lift}</span></div>
			{#if WEIGHT_MODES.has(mode) && board.weight}
				<div class="weight">{board.weight}<span class="kg">&nbsp;{labels.kg}</span></div>
			{/if}

			{#if showDecisionBox}
				<div class="decisionBox">
					{#if board.down}
						<div class="down" aria-label="down">
							<svg viewBox="0 0 16 16" aria-hidden="true">
								<path fill="currentColor" fill-rule="evenodd" d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zM6.6 4h2.8v4.2H12L8 12.4 4 8.2h2.6z" />
							</svg>
						</div>
					{:else}
						<div class="reviewDecisions" class:threeJurors={board.juryDecisions?.length === 3}>
							<VoteLights cells={board.decisions || []} shape="rect" />
							<VoteLights cells={board.juryDecisions || []} marks />
						</div>
					{/if}
				</div>
			{:else if COUNTDOWN_MODES.has(mode)}
				<div class="timer breakTime">
					<CountdownTimer timerData={data.breakTimer} color="skyblue" warningColor="skyblue" />
				</div>
			{:else if !isBreak}
				<div class="timer athleteTimer">
					<CountdownTimer timerData={data.timer} color="yellow" warningColor="yellow" />
				</div>
			{/if}

			<div class="attempts" class:besideDecision={reviewBarShown} style:visibility={attemptsHidden ? 'hidden' : 'visible'}>
				{#if reviewBarShown}
					<div class="reviewBar">
						{#if board.juryLabel}<span class="reviewStatus">{board.juryLabel}</span>{/if}
						{#if board.verdictText}<span class="reviewVerdict {board.verdict}">{board.verdictText}</span>{/if}
						{#if board.verdictRule}<span class="reviewRule">{board.verdictRule}</span>{/if}
					</div>
				{:else if row}
					<div class="results">
						<span class="category">{row.category}</span>
						<span class="spacer"></span>
						<span class="liftName">{@html labels.snatch}</span>
						{#each row.sattempts as attempt}<span class="cell {attempt.className}">{attempt.value}</span>{/each}
						<span class="showRank">{labels.rank} <b>{row.snatchRank}</b></span>
						<span class="spacer"></span>
						<span class="liftName">{@html labels.cleanJerk}</span>
						{#each row.cattempts as attempt}<span class="cell {attempt.className}">{attempt.value}</span>{/each}
						<span class="showRank">{labels.rank} <b>{row.cleanJerkRank}</b></span>
						<span class="spacer"></span>
						<span class="liftName" style:visibility={showDecisionBox ? 'hidden' : 'visible'}>{@html labels.total}</span>
						<span class="cell total" style:visibility={showDecisionBox ? 'hidden' : 'visible'}>{row.total}</span>
						<span class="showRank" style:visibility={showDecisionBox ? 'hidden' : 'visible'}>{labels.rank} <b>{row.totalRank}</b></span>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	:global(body) {
		margin: 0;
		padding: 0;
		background: transparent;
		overflow: hidden;
	}

	/* colours of the OWLCMS transparent video style (css/transparent/colors.css, which imports css/public/colors.css);
	   OWLCMS does not send its colors.css, so they are fixed here */
	.wrapper {
		--videoHeaderBackgroundColor: darkblue;
		--startNumberBoxColor: red;
		--athleteAttemptWeightColor: #a1e94e;
		--EmptyBackgroundColor: #4d4d4d;
		--BackgroundColor: var(--EmptyBackgroundColor);
		--TextColor: white;
		--GoodBackgroundColor: white;
		--GoodTextColor: black;
		--FailBackgroundColor: darkred;
		--FailTextColor: white;
		--TotalBackgroundColor: blue;
		--TotalTextColor: white;
		--CurrentTextColor: yellow;
		--attemptBarFontSize: 1.8em;
		--fontSizeRows-height: 1.35vmax;

		box-sizing: border-box;
		font-family: Arial, Helvetica, sans-serif;
		font-size: 14px;
		line-height: 1.4;
		color: white;
		background-color: var(--videoHeaderBackgroundColor);
		padding: 2vmin;
		overflow: hidden;
	}

	.wrapper * {
		box-sizing: border-box;
	}

	.bigTitle {
		display: grid;
		align-items: center;
		justify-content: center;
		text-align: center;
		height: 140px;
		line-height: 90px;
	}

	.nextGroup {
		font-size: 2em;
	}

	.attemptBar {
		display: grid;
		font-weight: bold;
		font-size: var(--attemptBarFontSize);
		justify-content: space-between;
		grid-template-columns: 4ch 1fr 0.5fr 10ch 10ch 15ch;
		grid-template-rows: auto auto;
		align-items: center;
		justify-items: center;
	}

	.startNumber {
		grid-column: 1 / 2;
		grid-row: 1;
	}

	.startNumber span {
		font-size: 70%;
		border: 0.2ex solid var(--startNumberBoxColor);
		display: flex;
		width: 1.5em;
		justify-content: center;
	}

	.fullName {
		font-size: 110%;
		justify-self: start;
		grid-column: 2 / 3;
		grid-row: 1;
		max-width: 100%;
	}

	.clubName {
		grid-column: 3 / 4;
		grid-row: 1;
		max-width: 100%;
	}

	.clubNameEllipsis {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.ellipsis {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.attempt {
		grid-column: 4 / 5;
		grid-row: 1;
	}

	.weight {
		color: var(--athleteAttemptWeightColor);
		grid-column: 5 / 6;
		grid-row: 1;
		white-space: nowrap;
	}

	.kg {
		font-size: 75%;
	}

	.timer {
		grid-column: 6 / 7;
		grid-row: 1;
	}

	/* the clock uses the font of the bar */
	.timer :global(.timer-display) {
		font-family: inherit;
		letter-spacing: normal;
		line-height: inherit;
	}

	.decisionBox {
		width: 100%;
		height: 100%;
		min-height: 2.2em;
		background-color: var(--videoHeaderBackgroundColor);
		grid-column: 6 / 7;
		grid-row: 1 / 3;
		z-index: 10;
		display: grid;
		align-items: center;
	}

	.down {
		color: lime;
		display: grid;
		place-items: center;
	}

	.down svg {
		height: 2em;
	}

	/* referee rectangles on top, jury circles underneath, sized as in currentathlete.css */
	.reviewDecisions {
		display: grid;
		grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
		align-items: center;
		width: 100%;
		height: 100%;
		padding-inline: 0.3em;
		--light-size: 1.5em;
		--light-border: white;
		--light-empty-border: white;
		--light-red: red;
		--light-mark: var(--videoHeaderBackgroundColor);
	}

	.reviewDecisions :global(.vote-lights) {
		justify-content: space-between;
		gap: 0;
		height: 100%;
	}

	.reviewDecisions :global(.vote-lights.rect .light) {
		width: 30%;
		height: 80%;
		border-radius: 5%;
	}

	/* three jurors: each circle centered under a referee rectangle */
	.reviewDecisions.threeJurors :global(.vote-lights.circle) {
		display: grid;
		grid-template-columns: repeat(3, 30%);
		justify-items: center;
		align-content: center;
	}

	.reviewDecisions :global(.vote-lights.circle .light) {
		border-width: 1px;
	}

	.attempts {
		font-weight: 200;
		grid-column: 1 / 7;
		grid-row: 2 / 3;
		justify-self: center;
		width: 100%;
		margin-block-start: 0.33em;
	}

	/* the review status is centered in the space left of the lights */
	.attempts.besideDecision {
		grid-column: 1 / 6;
	}

	.results {
		display: flex;
		align-items: stretch;
		margin-block-start: 0.3em;
		background-color: var(--BackgroundColor);
		color: var(--TextColor);
		padding: 0.2em;
		padding-inline-end: 1em;
		font-weight: normal;
		line-height: 2em;
	}

	.results > * {
		font-size: var(--fontSizeRows-height);
		line-height: 2em;
		border: 1px solid transparent;
		background-clip: padding-box;
	}

	.results .spacer {
		flex-grow: 1;
	}

	.results .category,
	.results .liftName,
	.results .showRank {
		white-space: nowrap;
	}

	.results .category {
		padding-inline: 1ch;
	}

	.results .liftName {
		padding-inline-end: 0.5em;
	}

	.results .showRank {
		padding-inline: 0.5em;
	}

	.results .cell {
		flex: none;
		width: 4em;
		text-align: center;
		background-color: var(--EmptyBackgroundColor);
	}

	.results .good {
		background-color: var(--GoodBackgroundColor);
		color: var(--GoodTextColor);
		font-weight: bold;
	}

	.results .fail {
		background-color: var(--FailBackgroundColor);
		color: var(--FailTextColor);
		font-weight: bold;
	}

	.results .current {
		color: var(--CurrentTextColor);
		font-style: italic;
		font-weight: bold;
	}

	.results .next {
		color: gold;
		font-style: italic;
		font-weight: bold;
	}

	.results .request {
		font-style: italic;
	}

	.results .total {
		background-color: var(--TotalBackgroundColor);
		color: var(--TotalTextColor);
		font-weight: bold;
	}

	/* bottom row during a review: status, verdict and reason, as on the attempt board */
	.reviewBar {
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.2em 1em;
		min-height: 2.2em;
		margin-block-start: 0.3em;
		font-size: 80%;
		font-weight: bold;
		background-color: var(--BackgroundColor);
		color: var(--TextColor);
	}

	.reviewVerdict {
		padding-inline: 0.5em;
	}

	.reviewVerdict.good {
		background-color: var(--GoodBackgroundColor);
		color: var(--GoodTextColor);
	}

	.reviewVerdict.fail {
		background-color: var(--FailBackgroundColor);
		color: var(--FailTextColor);
	}

	.reviewRule {
		font-size: 125%;
		font-weight: normal;
	}
</style>
