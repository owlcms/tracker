<script>
	/**
	 * Attempt Board - Full screen layout
	 *
	 * The board is the one of OWLCMS, in a shadow root with its own style sheets: nothing of it is themed from here. The jury
	 * card on top of it and the plates gallery are those of the tracker.
	 */
	import PlatesGallery from '$lib/components/PlatesGallery.svelte';
	import { onDestroy, onMount, tick } from 'svelte';
	import { adjudicationKey, buildDecisionView, isCardVisible, latchAdjudicationCard } from '$lib/decision-display.js';
	import { athleteTimerCommand, attemptBoardBreakTimer, attemptBoardLightsCommand, breakTimerCommand } from '$lib/owlcms-board/board-state.js';

	export let data = {};
	export let options = {};

	let element;
	let ready = false;
	let sequence = 0;
	// what each clock and light of the element was last told
	let told = {};
	let toldElement = null;
	let colorSheet = null;

	$: board = data.board;
	$: settings = data.options || {};
	$: decision = data.decision || {};
	$: language = String(options.language || 'en');
	$: decisionView = buildDecisionView(decision, {
		isCurrentAthlete: (data.mode || 'WAIT') === 'CURRENT_ATHLETE',
		isBreak: data.isBreak || false,
		breakType: data.breakType,
		showDecisions: settings.showDecisions,
		showJuryVotes: settings.showJuryVotes
	});

	// what is behind the page, such as a video in OBS, is seen on the video stream
	$: if (ready) document.body.style.background = board?.properties.stylesDir.endsWith('/css-video') ? 'transparent' : '';

	$: if (ready && element && board) draw(element, board, decisionView, data);

	async function draw(target, board, view, data) {
		Object.assign(target, board.properties, {
			boardState: {
				...board.state,
				...attemptBoardBreakTimer(data.breakTimer, board.waitingBreak),
				decisionVisible: view.shown,
				sequence: ++sequence
			}
		});
		showColors(target, board.colorRules);
		await target.updateComplete;
		if (target !== element) return;
		if (target !== toldElement) {
			toldElement = target;
			told = {};
		}

		const clock = { clockOffsetMs: data.serverClockOffsetMs || 0 };
		for (const id of ['athleteTimer', 'breakTimer']) {
			const timer = target.shadowRoot?.getElementById(id);
			if (timer) timer.style.visibility = settings.showTimer === false ? 'hidden' : '';
		}
		tell('athleteTimer', 'timerCommandPayload', athleteTimerCommand(data.timer, clock));
		tell('breakTimer', 'timerCommandPayload', breakTimerCommand(data.breakTimer, board.waitingBreak, clock));

		const lights = target.shadowRoot?.getElementById('decisions');
		if (lights) Object.assign(lights, { showJuryDecisions: view.showJuryRow, juryDecisions: view.jury });
		tell('decisions', 'decisionPayload', attemptBoardLightsCommand(view, data.decision?.decisionState));
	}

	/** the colors of the theme, when they are not those of its style sheets. They come after these. */
	function showColors(target, rules = '') {
		const root = target.shadowRoot;
		if (!root || (!rules && !colorSheet)) return;
		colorSheet ||= new CSSStyleSheet();
		colorSheet.replaceSync(rules);
		if (!root.adoptedStyleSheets.includes(colorSheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, colorSheet];
	}

	/** give a command to an element of the board, when it is not the one that it already has */
	function tell(id, property, command) {
		const target = element.shadowRoot?.getElementById(id);
		if (!target || !command || told[id] === command.key) return;
		told[id] = command.key;
		target[property] = { ...command.payload, sequence: ++sequence };
	}

	onMount(async () => {
		// the elements can only be defined in the browser
		await import('$lib/owlcms-board/elements.js');
		await tick();
		ready = true;
	});

	// Jury Good Lift / No Lift card: kept after later messages (RESET, updates) clear adjudicationDecision
	let cardLatch = null;
	let cardNow = Date.now();
	let cardTimer = null;
	$: updateCard(decision, data);
	$: cardVisible = isCardVisible(cardLatch, cardNow);
	$: card = cardVisible ? cardLatch.card : null;
	
	function updateCard(currentDecision, currentData) {
		const adjudication = currentDecision?.adjudicationDecision || currentData?.fopUpdate?.adjudicationDecision || null;
		if (!adjudication) return;
		const receivedAt = currentDecision?.adjudicationDecisionReceivedAt || currentData?.fopUpdate?.adjudicationDecisionReceivedAt || null;
		const key = adjudicationKey(adjudication, receivedAt);
		const now = Date.now();
		const latched = latchAdjudicationCard(cardLatch, {
			adjudication,
			receivedAt,
			// a live decision message is new; a fetched one carries the age measured by the server
			ageMs: currentData?.adjudicationKey === key ? currentData.adjudicationAgeMs : 0,
			labels: currentData?.juryLabels,
			athleteName: currentDecision?.athleteFull || currentData?.fopUpdate?.athleteFull || '',
			durationMs: (Number(currentData?.options?.juryCardSeconds ?? 5)) * 1000,
			now
		});
		if (latched === cardLatch) return;
		cardLatch = latched;
		cardNow = now;
		clearTimeout(cardTimer);
		if (latched?.card) {
			cardTimer = setTimeout(() => { cardNow = Date.now(); }, Math.max(0, latched.expiresAt - now) + 50);
		}
	}
	
	onDestroy(() => clearTimeout(cardTimer));
</script>

<svelte:head>
	<title>{data.scoreboardName || 'Attempt Board'} - {data.competition?.name || 'OWLCMS'}</title>
	{#if board?.properties.sheetAddresses?.bigtitle}
		<!-- the browser ignores the fonts of the style sheets that are in the board -->
		<link rel="stylesheet" href={board.properties.sheetAddresses.bigtitle} />
	{/if}
</svelte:head>

<div class="board">
	{#if settings.platesGallery}
		<PlatesGallery initialThreeD={settings.threeDPlates !== false} />
	{:else if !board}
		<div class="waiting">{data.message || ''}</div>
	{:else if ready}
		<attempt-board-template bind:this={element} lang={language}></attempt-board-template>
	{/if}

	{#if card}
		<div class="jury-card-backdrop">
			<div class="jury-card" class:success={card.success} class:fail={!card.success}>
				<div class="jury-card-meta">
					{#if card.status}<div class="jury-card-status">{card.status}</div>{/if}
				</div>
				<div class="jury-card-decision">{card.success ? '✓' : '✕'} {card.decision}</div>
				<div class="jury-card-athlete">{card.athlete}</div>
				<div class="jury-card-attempt">{card.attempt}</div>
				{#if card.rule}<div class="jury-card-rule">{card.rule}</div>{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	:global(html),
	:global(body) {
		margin: 0;
		height: 100%;
	}

	:global(body) {
		background: #000;
		overflow: hidden;
	}

	/* what the board inherits from the page of OWLCMS (the dark Lumo theme of Vaadin, in its compact size) */
	.board {
		height: 100vh;
		width: 100%;
		overflow: hidden;
		color-scheme: dark;
		color: #fff;
		font-family: Arial, Helvetica, sans-serif;
		font-size: 0.875rem;
		line-height: 1.4;
		-webkit-text-size-adjust: 100%;
		text-size-adjust: 100%;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		--lumo-contrast: #fff;
		--lumo-contrast-20pct: rgba(214, 232, 255, 0.24);
	}

	.waiting {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: #888;
		font-size: 1.5rem;
	}

	/* === Jury Good Lift / No Lift card (matches OWLCMS jury-notification-card) === */
	.jury-card-backdrop {
		position: fixed;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 10;
	}
	
	.jury-card {
		display: grid;
		gap: 2vh;
		min-width: 60vw;
		max-width: 84vw;
		box-sizing: border-box;
		padding: 4vh 4vw;
		border-radius: 3vh;
		border: 0.8vh solid;
		text-align: center;
		box-shadow: 0 3vh 6vh rgba(0, 0, 0, 0.6);
	}
	
	.jury-card.success {
		border-color: #0b5f19;
		background: #ffffff;
		color: #0b5f19;
	}
	
	.jury-card.fail {
		border-color: #ffffff;
		background: #9a0000;
		color: #ffffff;
	}
	
	.jury-card-meta {
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		gap: 1.5vh;
	}
	
	.jury-card-status {
		font-size: 5vh;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	
	.jury-card-decision {
		font-size: 11vh;
		line-height: 1;
		font-weight: 800;
		text-transform: uppercase;
	}
	
	.jury-card-athlete {
		font-size: 7vh;
		line-height: 1.1;
		font-weight: 700;
	}
	
	.jury-card-attempt {
		font-size: 5vh;
		opacity: 0.92;
	}
	
	.jury-card-rule {
		font-size: 5vh;
		font-weight: 700;
	}
</style>
