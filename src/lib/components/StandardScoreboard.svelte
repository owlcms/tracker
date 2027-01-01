<script>
	import { createTimer } from '$lib/timer-logic.js';
	import { page } from '$app/stores';
	import { onMount, onDestroy } from 'svelte';
	import RecordsSection from '$lib/components/RecordsSection.svelte';
	import CurrentAttemptBar from '$lib/components/CurrentAttemptBar.svelte';
	import AthletesGrid from '$lib/components/AthletesGrid.svelte';
	import DecisionBlockBar from '$lib/components/DecisionBlockBar.svelte';
	import InactivityOverlay from '$lib/components/InactivityOverlay.svelte';
	
	// Props passed from parent route
	export let data = {};
	export let options = {};
	
	// Timer state using reusable timer logic (not used directly, but kept for compatibility)
	let timerState = { seconds: 0, isRunning: false, isWarning: false, display: '0:00' };
	
	// Create timer instance
	const timer = createTimer();
	const unsubscribe = timer.subscribe(state => {
		timerState = state;
	});
	
	// Use pre-translated headers from server (optimized for cloud)
	$: headers = data.headers || {};

	onMount(() => {
		timer.start(data.timer);
	});
	
	onDestroy(() => {
		timer.stop();
		unsubscribe();
	});
	
	$: currentAttempt = data.currentAttempt;
	$: allAthletes = data.sortedAthletes || [];  // Standardized field name across all scoreboards
	$: decisionState = data.decision || {};
	
	// Use displayMode from server (computed by shared timer-decision-helpers)
	$: displayMode = data.displayMode || 'none';
	
	// What to show: everything, unless the address of the page or the settings of the scoreboard say otherwise
	$: isShown = (key) => String($page.url.searchParams.get(key) ?? options[key] ?? data.options?.[key]) !== 'false';
	$: showCurrentAttempt = isShown('showCurrentAttempt');
	$: showLeaders = isShown('showLeaders');
	$: hasLeaders = data.leaders && data.leaders.length > 0;
	$: showRecords = isShown('showRecords');
	$: hasRecords = (data.records && data.records.length > 0) || !!data.personalRecords;
	$: showDecisionSection = isShown('showDecisionSection');
	// the decisions of the referees in the top bar, also when the decision section has them
	$: showTopDecisions = isShown('showTopDecisions');
	// vFill=true: 1fr elastic row pushes leaders to bottom
	// vFill=false: 1.5em fixed height spacer
	$: vFill = isShown('vFill');
	
	// Compute grid template rows based on showLeaders and available leaders
	// vFill controls whether the spacer row is elastic (1fr) or fixed (1.5em)
	$: spacerSize = vFill ? '1fr' : '1.5em';
	$: computedGridTemplateRows = (() => {
		if (showLeaders && hasLeaders) {
			return `repeat(${data.resultRows || 0}, minmax(10px, auto)) ${spacerSize} repeat(${data.leaderRows || 0}, minmax(10px, auto))`;
		} else {
			return `repeat(${data.resultRows || 0}, minmax(10px, auto)) ${spacerSize}`;
		}
	})();
	
	// Sync timer with server when data changes
	$: if (data.timer) {
		timer.syncWithServer(data.timer);
	}
</script>

<script context="module">
	export function shouldRenderFlag(url) {
		if (!url) return false;
		if (typeof url === 'string' && url.startsWith('data:image/')) return false;
		return true;
	}
</script>

<svelte:head>
	<title>{data.scoreboardName || 'Scoreboard'} - {data.competition?.name || 'OWLCMS'}</title>
</svelte:head>

<div class="scoreboard">
	<!-- Current Lifter Header (only show when we have data and session is selected) -->
	{#if showCurrentAttempt && data.status !== 'waiting' && data.attemptBarClass !== 'hide-because-null-session'}
		<CurrentAttemptBar 
			currentAttempt={data.currentAttempt}
			timerData={data.timer}
			breakTimerData={data.breakTimer}
			displayMode={displayMode}
			decisionState={data.decision}
			scoreboardName={data.scoreboardName}
			sessionStatus={data.sessionStatus}
			competition={data.competition}
			breakTitle={data.breakTitle}
			showDecisionLights={showTopDecisions}
			showTimer={true}
			compactMode={false}
		/>
	{/if}

	<!-- Main Scoreboard Table -->
	<main class="main">
		{#if data.status === 'waiting'}
			<div class="waiting">
				<p>{data.message || 'Waiting for competition data...'}</p>
			</div>
		{:else if data.attemptBarClass === 'hide-because-null-session'}
			<div class="waiting">
				<p>{headers.waitingNextSession}</p>
			</div>
		{:else}
			<div class="grid-container" class:no-vfill={!vFill} style="--template-rows: {computedGridTemplateRows}">
				<AthletesGrid 
					allAthletes={allAthletes}
					headers={headers} 
					showLeaders={showLeaders}
					hasLeaders={hasLeaders}
					data={data}
				/>
			</div>

			<!-- Records Section (Below Grid, Not Part of Grid) -->
			{#if showRecords && hasRecords}
				<RecordsSection records={data.records} personalRecords={data.personalRecords} headers={headers} recordStatus={data.recordStatus} />
			{/if}
		{/if}
	</main>

	{#if showDecisionSection && data.status !== 'waiting' && data.attemptBarClass !== 'hide-because-null-session'}
		<DecisionBlockBar
			decisionBlock={data.decisionBlock}
			decisionState={data.decision?.decisionState}
			initialJury={data.initialJury}
			mode={data.mode || 'WAIT'}
			currentAttempt={data.currentAttempt}
			currentAthleteAgeGroups={data.currentAthleteAgeGroups || ''}
			breakText={data.decisionBlockBreakText || ''}
			timerData={data.timer}
			breakTimerData={data.breakTimer}
			labels={data.decisionBlockLabels || {}}
			options={data.decisionBlockOptions || {}}
			competition={data.competition}
			serverClockOffsetMs={data.serverClockOffsetMs || 0}
		/>
	{/if}
</div>

<InactivityOverlay {data} />

<style>
	:global(body) {
		margin: 0;
		padding: 0;
		background: #000;
		color: #fff;
		font-family: Arial, sans-serif;
		overflow: hidden;
	}
	
	.scoreboard {
		width: 100vw;
		height: 100vh;
		height: 100dvh;
		background: #000;
		color: #fff;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	
	/* Main grid */
	.main {
		flex: 1;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
		padding: 8px;
		background: #000;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	/* Waiting state */
	.waiting {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		font-size: 1.5rem;
		color: #888;
	}

	/* The athlete grid includes the previous-session leaders section. Fill
	   available space when rows are short, but do not shrink below the grid's
	   actual row content when rows exceed the viewport. */
	.grid-container {
		flex: 1 0 auto;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.grid-container :global(.scoreboard-grid) {
		flex: 1 0 auto;
	}

	/* Records are a separate block after the grid; keep them in the scroll flow
	   instead of letting flexbox compress them. */
	.main :global(.records-section) {
		flex: 0 0 auto;
	}

	/* When vFill=false, don't expand - let grid use natural height */
	.grid-container.no-vfill {
		flex: 0 0 auto;
	}

	/* Scrollbar styling */
	.main::-webkit-scrollbar {
		width: 0.625rem;
	}

	.main::-webkit-scrollbar-track {
		background: #000;
	}

	.main::-webkit-scrollbar-thumb {
		background: #333;
		border-radius: 0.3125rem;
	}

	.main::-webkit-scrollbar-thumb:hover {
		background: #555;
	}

	/* Responsive adjustments for landscape mode */
	@media (max-width: 1366px) and (orientation: landscape) {
		.main {
			padding: 6px;
		}
	}

	@media (max-width: 1280px) and (orientation: landscape) {
		.main {
			padding: 5px;
		}
	}

	@media (max-width: 926px) and (orientation: landscape) {
		.main {
			padding: 4px;
		}

		.waiting {
			font-size: 1.2rem;
		}
	}
</style>
