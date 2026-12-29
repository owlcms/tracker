<script>
	import { onMount, onDestroy } from 'svelte';
	import { createTimer } from '$lib/timer-logic';
	import VoteLights from '$lib/components/VoteLights.svelte';
	import { createJuryReviewDisplay } from '$lib/jury-review-display.js';
	import { createResultHold } from './result-hold.js';

	export let data = {};

	// Timer management
	const timer = createTimer();
	let timerState = { display: '0:00' };

	const unsubscribe = timer.subscribe((state) => {
		timerState = state;
	});

	onMount(() => {
		if (data.timer && data.timer.visible) {
			timer.start(data.timer);
		}
	});

	onDestroy(() => {
		timer.stop();
		unsubscribe();
	});

	// Reactive sync on server updates
	// Only sync and start timer if it should be visible
	$: if (data.timer) {
		if (data.timer.visible) {
			timer.syncWithServer(data.timer);
		} else {
			// Stop timer if it becomes invisible (e.g., during break)
			timer.stop();
		}
	}

	// Get position classes
	$: positionClass = data.options?.position || 'bottom-left';
	$: fontSizeClass = `font-${data.options?.fontSize || 'medium'}`;

	// Display mode determines what shows on the right side
	// 'decision' > 'break' > 'athlete' > 'none' (priority order)
	$: displayMode = data.displayMode || 'none';
	$: showAthleteTimer = displayMode === 'athlete';
	$: showBreakTimer = displayMode === 'break';
	$: showDecisions = displayMode === 'decision';
	
	// Jury review and verdict replace the current athlete and the clock; a verdict goes away when it expires
	const juryReview = createJuryReviewDisplay();
	onDestroy(() => juryReview.stop());
	$: juryReview.set(data.juryReview, data.serverClockOffsetMs);
	$: review = $juryReview;

	// The current athlete; no lights yet during the down signal
	const NO_LIGHTS = { referees: [], jury: [] };
	$: info = data.currentAthleteInfo;
	$: current = info?.attempt && !showBreakTimer
		? { athlete: info, decisions: showDecisions ? { referees: ['empty', 'empty', 'empty'], jury: data.juryCells || [] } : NO_LIGHTS, review: null, clock: showDecisions ? data.stoppedClock : '' }
		: null;
	$: reviewCard = review
		? {
			athlete: { ...review.athlete, attempt: review.texts.attempt, weight: review.weight },
			decisions: review.initial,
			review,
			clock: data.stoppedClock
		}
		: null;
	// the result people are waiting for: the jury verdict, or the decision on the lift
	$: result = review?.kind === 'verdict'
		? { key: review.key, final: true, card: reviewCard }
		: data.liftDecision
			? { key: data.liftDecision.key, final: data.liftDecision.final, card: { ...data.liftDecision, review: null, clock: data.stoppedClock } }
			: null;

	// Check if displaying interruption message (STOP/STOPP text)
	$: isInterruption = Boolean(data.breakTimer?.displayText);

	// For break timer, we need to start countdown from break timer data
	let breakTimerState = { display: '0:00' };
	const breakTimer = createTimer();
	
	const breakUnsubscribe = breakTimer.subscribe((state) => {
		breakTimerState = state;
	});

	$: if (data.breakTimer && showBreakTimer && !data.breakTimer?.displayText) {
		breakTimer.start(data.breakTimer);
	} else if (!showBreakTimer || data.breakTimer?.displayText) {
		breakTimer.stop();
	}

	$: if (data.breakTimer) breakTimer.syncWithServer(data.breakTimer);

	onDestroy(() => {
		breakTimer.stop();
		breakUnsubscribe();
	});

	// A result stays while the jury votes, then for a minimum time
	const resultHold = createResultHold();
	onDestroy(() => resultHold.stop());
	$: underReview = review?.kind === 'review';
	$: resultHold.set({
		current: underReview ? reviewCard : current,
		result,
		millis: (Number(data.options?.holdSeconds) || 0) * 1000,
		clockRunning: data.timer?.state === 'running',
		release: underReview || isInterruption
	});
	$: shown = $resultHold.card;

	// the clock is on the second line of the card; with a decision, a review or a held result, where it was stopped
	$: clock = $resultHold.held || underReview || showDecisions ? shown?.clock || ''
		: showBreakTimer ? data.breakTimer?.displayText || breakTimerState.display
		: showAthleteTimer && data.timer?.visible && info ? timerState.display
		: '';
</script>

<script context="module">
export function shouldRenderFlag(url) {
	if (!url) return false;
	if (typeof url === 'string' && url.startsWith('data:image/')) return false;
	return true;
}
</script>

<div class="lower-third-overlay {positionClass} {fontSizeClass}"
	style:--card-color={data.options?.backgroundColor}
	style:--card-opacity={`${data.options?.backgroundOpacity ?? 85}%`}
	style:--timer-color={data.options?.timerColor}
	style:--break-timer-color={data.options?.breakTimerColor}
	style:--weight-color={data.options?.weightColor}>
	{#if shown}
		<!-- The athlete card; it grows upwards as lines are added -->
		<div class="athlete-card">
			<div class="card-line">
				<span class="card-name">{shown.athlete.fullName}</span>
				{#if shouldRenderFlag(shown.athlete.flagUrl)}
					<img src={shown.athlete.flagUrl} alt={shown.athlete.teamName} class="team-flag" />
				{/if}
				<span class="card-team">{shown.athlete.teamName}</span>
			</div>
			<div class="card-line card-lift">
				<span>{shown.athlete.category}</span>
				<span>{shown.athlete.attempt}</span>
				{#if shown.athlete.weight}<span class="card-weight">{shown.athlete.weight}{data.labels?.kg || ''}</span>{/if}
				{#if clock}<span class="card-clock" class:break={showBreakTimer && !shown.clock}>{clock}</span>{/if}
			</div>
			{#if shown.athlete.attempts?.length}
				<div class="card-line attempts-line">
					<span class="lift-name">{@html data.labels?.snatch || ''}</span>
					{#each shown.athlete.attempts.slice(0, 3) as attempt}<span class="attempt {attempt.status}">{attempt.value}</span>{/each}
					<span class="lift-name second">{@html data.labels?.cleanJerk || ''}</span>
					{#each shown.athlete.attempts.slice(3) as attempt}<span class="attempt {attempt.status}">{attempt.value}</span>{/each}
					<span class="lift-name total-label">{@html data.labels?.total || ''}</span>
					<span class="attempt total">{shown.athlete.total || ''}</span>
				</div>
			{/if}
			{#if shown.decisions.referees.length || shown.decisions.jury.length}
				<div class="card-line votes-line">
					<span class="votes-label">{data.labels?.decisions || ''}</span>
					<VoteLights cells={shown.decisions.referees} shape="rect" />
					<div class="jury-votes" class:shown={shown.decisions.jury.length}><VoteLights cells={shown.decisions.jury} /></div>
				</div>
			{/if}
			{#if shown.review?.revote}
				<div class="card-line votes-line" class:voting={!shown.review.verdict}>
					<span class="votes-label">{shown.review.texts.revote}</span>
					<VoteLights cells={shown.review.revote.referees} shape="rect" />
					<div class="jury-votes" class:shown={shown.review.revote.jury.length}><VoteLights cells={shown.review.revote.jury} /></div>
				</div>
			{/if}
			{#if shown.review?.verdict}
				<div class="card-line result-line {shown.review.texts.verdictClass}">
					<span class="result">{shown.review.texts.verdict}</span>
					{#if shown.review.texts.rule}<span class="reason">{shown.review.texts.rule}</span>{/if}
				</div>
			{/if}
		</div>
	{:else if info?.break}
		<!-- Break or interruption: the session on the first line, then the reason and the countdown -->
		<div class="athlete-card">
			{#if info.break.session || info.break.description}
				<div class="card-line">
					<span class="break-session">{info.break.session}</span>
					<span class="break-session">{info.break.description}</span>
				</div>
			{/if}
			<div class="card-line card-lift">
				<span class="break-reason">{info.break.reason}</span>
				{#if clock}<span class="card-clock" class:break={showBreakTimer} class:stop={isInterruption}>{clock}</span>{/if}
			</div>
		</div>
	{:else if info || clock}
		<!-- Another message, then the countdown on the second line -->
		<div class="athlete-card">
			{#if info}
				<div class="card-line"><span class="card-name">{info.fullName}</span></div>
			{/if}
			{#if clock}
				<div class="card-line card-lift"><span class="card-clock" class:break={showBreakTimer} class:stop={isInterruption}>{clock}</span></div>
			{/if}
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

	/* Transparent overlay container */
	.lower-third-overlay {
		position: fixed;
		display: flex;
		align-items: flex-end;
		padding: 5rem;
		z-index: 9999;
		pointer-events: none; /* Allow click-through */
	}

	/* Position classes */
	.bottom-right {
		bottom: 0;
		right: 0;
		left: 0;
		justify-content: flex-end;
	}

	.bottom-left {
		bottom: 0;
		left: 0;
		right: 0;
		justify-content: flex-start;
		padding: 3rem;
	}

	.top-right {
		align-items: flex-start;
		top: 0;
		right: 0;
		left: 0;
		justify-content: flex-end;
	}

	.top-left {
		align-items: flex-start;
		top: 0;
		left: 0;
		right: 0;
		justify-content: flex-start;
	}

	.bottom-right .athlete-card { transform-origin: bottom right; }
	.top-right .athlete-card { transform-origin: top right; }
	.top-left .athlete-card { transform-origin: top left; }

	.team-flag {
		height: 1.2rem;
		max-width: 1.5rem;
		object-fit: contain;
	}
	.team-flag[src^="data:image/"] { display: none; }

	/* Athlete card: one line per step */
	.athlete-card {
		min-width: min(48em, 100%);
		max-width: 100%;
		transform: scale(0.75);
		transform-origin: bottom left;
		overflow: hidden;
		background: color-mix(in srgb, var(--card-color, #000000) var(--card-opacity, 85%), transparent);
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 8px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
		backdrop-filter: blur(10px);
		color: #ffffff;
	}

	.card-line {
		display: flex;
		align-items: center;
		gap: 1em;
		padding: 0.4em 1.25em;
		font-size: 1.25em;
	}

	.card-line + .card-line {
		border-top: 1px solid rgba(255, 255, 255, 0.12);
	}

	.card-name {
		font-size: 1.25em;
		font-weight: 700;
		white-space: nowrap;
	}

	.card-team {
		color: #e0e0e0;
	}

	.card-lift {
		gap: 2em;
	}

	/* the session and its description look the same */
	.break-session {
		font-size: 1.1em;
		font-weight: 500;
		white-space: nowrap;
	}

	.break-reason {
		flex: 1;
		min-width: 0;
		font-size: 1.35em;
		font-weight: 700;
	}

	/* the weight and clock colours of the OWLCMS "no grid" style (css/nogrid/colors.css) */
	.card-lift {
		min-height: 2.9em;
	}

	.card-weight {
		color: var(--weight-color, #2597f1);
		font-size: 1.6em;
		font-weight: 700;
		line-height: 1;
	}

	.card-clock {
		margin-inline-start: auto;
		color: var(--timer-color, #fde047);
		font-size: 1.6em;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.card-clock.break {
		color: var(--break-timer-color, #87ceeb);
	}

	/* STOP during an interruption */
	.card-clock.stop {
		color: #f97316;
	}

	/* the six attempts; good and failed lifts as in the OWLCMS "no grid" style */
	.attempts-line {
		gap: 0.3em;
	}

	.lift-name {
		margin-inline-end: 0.4em;
		white-space: nowrap;
	}

	.lift-name.second,
	.lift-name.total-label {
		margin-inline-start: auto;
		padding-inline-start: 1em;
	}

	.attempt {
		width: 3.2em;
		min-height: 1.5em;
		border-radius: 4px;
		background: rgba(255, 255, 255, 0.1);
		line-height: 1.5;
		text-align: center;
	}

	.attempt.total {
		font-weight: 700;
		background: rgba(255, 255, 255, 0.18);
	}

	.attempt.good {
		background: #edf1f5;
		color: #111827;
		font-weight: 700;
	}

	.attempt.bad {
		background: darkred;
		font-weight: 700;
	}

	.attempt.current {
		color: #fde047;
		font-weight: 700;
	}

	.attempt.request,
	.attempt.next {
		font-style: italic;
	}

	/* label, referees, jury: the lights line up from one line to the next */
	.votes-line {
		display: grid;
		grid-template-columns: minmax(12em, 1fr) 8em auto;
		--light-size: 1.5em;
		--light-radius: 0.25em;
		--light-mark: #111111;
	}

	.votes-label {
		grid-column: 1;
	}

	.jury-votes {
		grid-column: 3;
		min-height: var(--light-size);
	}

	.jury-votes.shown {
		padding-inline-start: 1em;
		border-inline-start: 1px solid rgba(255, 255, 255, 0.4);
	}

	.votes-line.voting .votes-label {
		color: #fbbf24;
		font-weight: 700;
	}

	.result-line {
		flex-wrap: wrap;
		gap: 0 1.5em;
	}

	.result-line.good {
		background: #f5f5f5;
		color: #111111;
	}

	.result-line.fail {
		background: #c82837;
	}

	.result {
		font-size: 1.3em;
		font-weight: 700;
		text-transform: uppercase;
	}

	.font-small .athlete-card {
		font-size: 0.85rem;
	}

	.font-medium .athlete-card {
		font-size: 1rem;
	}

	.font-large .athlete-card {
		font-size: 1.25rem;
	}

	@media (max-width: 768px) {
		.lower-third-overlay {
			padding: 10px;
		}
	}
</style>
