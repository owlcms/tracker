<script>
	/**
	 * A standard scoreboard in one of the themes of OWLCMS: the results board that OWLCMS has for it, in a shadow root with its own style sheets.
	 * Nothing of the board is styled from here, and its styles do not go out of it.
	 */
	import { onDestroy, onMount, tick } from 'svelte';
	import { computeDecisionBlockView } from '$lib/decision-block-display.js';
	import { createDecisionSectionVotes } from '$lib/decision-section-votes.js';
	import {
		athleteTimerCommand, breakTimerCommand, decisionCommand, decisionSectionProperties, sectionLightsCommand, stopwatchCommand
	} from '$lib/owlcms-board/board-state.js';
	import InactivityOverlay from './InactivityOverlay.svelte';

	export let data = {};
	export let options = {};

	let element;
	let ready = false;
	let holdTimeout;
	let holdsEnded = 0;
	let sequence = 0;
	// what each clock and light was last told
	const told = {};
	const votesToShow = createDecisionSectionVotes();

	$: board = data.board;
	$: mode = data.mode || board?.properties.mode || 'WAIT';
	$: clockOffsetMs = data.serverClockOffsetMs || 0;
	$: language = String(options.language || 'en');
	// computed again with new data, and when the time to hold a decision ends
	$: view = computeDecisionBlockView({
		decisionBlock: data.decisionBlock,
		mode,
		currentAttempt: data.currentAttempt,
		currentAthleteAgeGroups: data.currentAthleteAgeGroups || '',
		breakText: data.decisionBlockBreakText || '',
		timerData: data.timer,
		breakTimerData: data.breakTimer,
		labels: data.decisionBlockLabels || {},
		showStopwatch: data.decisionBlockOptions?.showStopwatch === true,
		showAgeGroups: data.decisionBlockOptions?.showAgeGroups === true,
		now: currentTime(holdsEnded),
		serverClockOffsetMs: clockOffsetMs
	});

	$: votes = votesToShow({
		active: view.decisionActive,
		showJury: data.decisionBlockOptions?.showJury === true,
		decisionBlock: data.decisionBlock,
		decisionState: data.decision?.decisionState,
		initialJury: data.initialJury
	});

	$: if (ready) waitForHold(view.remainingHoldMs);

	function currentTime() {
		return Date.now();
	}

	function waitForHold(millis) {
		clearTimeout(holdTimeout);
		if (millis !== null) holdTimeout = setTimeout(() => { holdsEnded += 1; }, millis + 25);
	}

	// what is behind the page, such as a video in OBS, is seen on the video stream
	$: if (ready) document.body.style.background = board?.properties.stylesDir.endsWith('/css-video') ? 'transparent' : '';

	$: if (ready && element && board) draw(board, mode, view, votes, data);

	// the rules for the columns, after those of the style sheets
	let columnSheet;
	function showColumns(rules = '') {
		const root = element.shadowRoot;
		if (!root || (!rules && !columnSheet)) return;
		columnSheet ||= new CSSStyleSheet();
		columnSheet.replaceSync(rules);
		if (!root.adoptedStyleSheets.includes(columnSheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, columnSheet];
	}

	async function draw(board, mode, view, votes, data) {
		for (const name of ['ranking-order', 'always-category-header']) {
			if (board.attributes[name]) element.setAttribute(name, board.attributes[name]);
			else element.removeAttribute(name);
		}
		Object.assign(element, board.properties, decisionSectionProperties(view, {
			votes, decisionBlock: data.decisionBlock, breakTimer: data.breakTimer, mode, athlete: data.currentAttempt, breakText: data.decisionBlockBreakText
		}), { mode, decisionVisible: data.decision?.visible === true });
		showColumns(board.columnRules);
		await element.updateComplete;
		if (!element) return;

		const clock = { clockOffsetMs };
		const athleteTimer = athleteTimerCommand(data.timer, clock);
		const breakTimer = breakTimerCommand(data.breakTimer, board.waitingBreak, clock);
		tell('timer', 'timerCommandPayload', athleteTimer);
		tell('decisionSectionTimer', 'timerCommandPayload', athleteTimer);
		tell('breakTimer', 'timerCommandPayload', breakTimer);
		tell('decisionSectionBreakTimer', 'timerCommandPayload', breakTimer);
		tell('decisionSectionStopwatch', 'timerCommandPayload', stopwatchCommand(view.stopwatchVisible ? data.decisionBlock?.reviewStartMillis : null, clock));
		tell('decisions', 'decisionPayload', decisionCommand(data.decision));
		tell('decisionSectionReferee', 'decisionPayload', sectionLightsCommand(view.refLights, votes.referees));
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

	onDestroy(() => clearTimeout(holdTimeout));
</script>

<svelte:head>
	<title>{data.scoreboardName || ''} - {data.competition?.name || 'OWLCMS'}</title>
	{#if board?.properties.sheetAddresses?.bigtitle}
		<!-- the browser ignores the fonts of the style sheets that are in the board -->
		<link rel="stylesheet" href={board.properties.sheetAddresses.bigtitle} />
	{/if}
</svelte:head>

{#if board}
	<div
		class="board"
		theme={board.logos ? '--board-logo-left: url(/local/logos/left.png); --board-logo-right: url(/local/logos/right.png);' : ''}
	>
		{#if ready}
			<svelte:element this={board.element} bind:this={element} lang={language}></svelte:element>
		{/if}
	</div>
{:else}
	<div class="waiting">{data.message || ''}</div>
{/if}

<InactivityOverlay {data} />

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

	/* what the board inherits from the page of OWLCMS (the Lumo theme of Vaadin, in its compact size) */
	.board {
		height: 100vh;
		width: 100%;
		color-scheme: light;
		color: hsla(214, 40%, 16%, 0.94);
		font-size: 0.875rem;
		line-height: 1.4;
		-webkit-text-size-adjust: 100%;
		text-size-adjust: 100%;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		--lumo-contrast: #192434;
		--lumo-contrast-20pct: rgba(28, 55, 90, 0.16);
	}

	.waiting {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100vh;
		color: #888;
		font-family: Arial, sans-serif;
		font-size: 1.5rem;
	}
</style>
