/**
 * What the clocks and the lights of the OWLCMS board are told. OWLCMS sends commands to these elements when something happens;
 * here they are made from the state that the page has. Each has a key, and is given to the element only when the key changes.
 */

/** the time left, on the clock of this computer */
function secondsLeft(timer, clockOffsetMs, now) {
	const millis = timer.endTimeMillis ? timer.endTimeMillis - (now + clockOffsetMs) : timer.timeRemaining;
	return Math.max(0, (millis || 0) / 1000);
}

const clock = (command, seconds, more = {}) => ({ command, seconds, silent: true, ...more });

/** the clock of the athlete */
export function athleteTimerCommand(timer, { clockOffsetMs = 0, now = Date.now() } = {}) {
	if (!timer) return null;
	const running = timer.state === 'running';
	const command = running ? 'start' : timer.state === 'set' ? 'display' : 'pause';
	return {
		key: running ? `start|${timer.endTimeMillis ?? timer.timeRemaining}` : `${command}|${timer.timeRemaining}`,
		payload: clock(command, running ? secondsLeft(timer, clockOffsetMs, now) : (timer.timeRemaining || 0) / 1000)
	};
}

/** whether the countdown of a break is running: not during a break that has no end, nor before it is started */
export const isCountingDown = (breakTimer) => breakTimer?.state === 'running' && breakTimer.visible === true && !breakTimer.displayText;

/** The clock of the break. `waiting` is the time to show when the countdown is not started: { indefinite, millis } */
export function breakTimerCommand(breakTimer, waiting = {}, { clockOffsetMs = 0, now = Date.now() } = {}) {
	if (isCountingDown(breakTimer)) {
		return {
			key: `start|${breakTimer.endTimeMillis ?? breakTimer.timeRemaining}`,
			payload: clock('start', secondsLeft(breakTimer, clockOffsetMs, now))
		};
	}
	const seconds = waiting.indefinite ? 0 : (waiting.millis || 0) / 1000;
	return { key: `display|${seconds}`, payload: clock('display', seconds, { indefinite: Boolean(waiting.indefinite) }) };
}

/** the time since the start of a review */
export function stopwatchCommand(startMillis, { clockOffsetMs = 0, now = Date.now() } = {}) {
	if (!startMillis) return { key: 'display', payload: clock('display', 0) };
	// it counts up to an hour
	return {
		key: `start|${startMillis}`,
		payload: clock('start', Math.max(0, (now + clockOffsetMs - startMillis) / 1000), { countUp: true, startTime: 3600 })
	};
}

const asBoolean = (decision, good, bad) => (decision === good ? true : decision === bad ? false : null);

/** the lights next to the name of the athlete: the down signal, then the decision */
export function decisionCommand(decision) {
	if (!decision?.visible) return { key: 'reset', payload: { mode: 'reset', showDecision: false } };
	const refs = [decision.ref1, decision.ref2, decision.ref3];
	if (decision.type !== 'FULL_DECISION' && decision.down) return { key: 'down', payload: { mode: 'down', singleRef: decision.isSingleReferee === true } };
	return {
		key: `decision|${decision.isSingleReferee === true}|${refs.join()}`,
		payload: lights(decision.isSingleReferee, refs.map((ref) => asBoolean(ref, 'good', 'bad')))
	};
}

/**
 * The lights of the decision section, which stay after the decision. `refLights` is that of the decision block, and `votes` the
 * new votes of the referees in a panel: until all have voted, they only say who has.
 */
export function sectionLightsCommand(refLights, votes = null) {
	if (votes) {
		if (votes.every((cell) => cell === 'white' || cell === 'red')) return sectionLightsCommand({ refs: votes });
		return { key: `panel|${votes.join()}`, payload: { mode: 'panel', refStates: votes } };
	}
	if (!refLights) return { key: 'reset', payload: { mode: 'reset', showDecision: false } };
	const refs = refLights.refs || [];
	return {
		key: `decision|${refLights.singleRef === true}|${refs.join()}`,
		payload: lights(refLights.singleRef, [0, 1, 2].map((index) => asBoolean(refs[index], 'white', 'red')))
	};
}

/**
 * The lights of the attempt board: the down signal, the decision, or the votes of a review. The circles of the jury are
 * properties of the element during a decision, and come with the votes of a review.
 * @param {object} view see buildDecisionView
 * @param {object} [decisionState] as sent by OWLCMS
 */
export function attemptBoardLightsCommand(view, decisionState = null) {
	if (!view.shown) return { key: 'reset', payload: { mode: 'reset', showDecision: false } };
	if (view.down) return { key: 'down', payload: { mode: 'down', singleRef: view.singleRef } };
	const reviewVote = decisionState?.reviewVoteOpen === true || decisionState?.reviewVoteCalled === true;
	if (reviewVote || view.refs.includes('voted')) {
		// without the seven-person panel, only the jury votes again
		const hideReferees = reviewVote && decisionState?.panelProcedure !== true && view.refs.every((ref) => ref === 'empty');
		return {
			key: `panel|${hideReferees}|${view.refs.join()}|${view.jury.join()}`,
			payload: { mode: 'panel', singleRef: false, hideReferees, refStates: view.refs, juryStates: view.jury }
		};
	}
	return {
		key: `decision|${view.singleRef}|${view.refs.join()}`,
		payload: lights(view.singleRef, view.refs.map((ref) => asBoolean(ref, 'white', 'red')))
	};
}

/** Whether the attempt board shows the clock of a break: its time is known, started or not. See AbstractAttemptBoard.buildBreakState */
export function attemptBoardBreakTimer(breakTimer, waiting = {}) {
	const running = isCountingDown(breakTimer);
	return { breakTimerRunning: running, breakTimerHasTime: running || (!waiting.indefinite && waiting.millis > 0) };
}

/** with a single referee, the light in the middle is used, whichever it was */
function lights(singleRef, refs) {
	const [ref1, ref2, ref3] = singleRef ? [null, refs[1] ?? refs[0] ?? refs[2], null] : refs;
	return { mode: 'decision', singleRef: singleRef === true, ref1, ref2, ref3 };
}

/**
 * The properties of the decision section, from the view of it that all the scoreboards have (computeDecisionBlockView).
 * `votes`: see decision-section-votes.js
 */
export function decisionSectionProperties(view, { votes, decisionBlock, breakTimer, mode, athlete, breakText }) {
	const current = mode === 'CURRENT_ATHLETE' && Boolean(athlete?.fullName);
	return {
		decisionSectionDecisionActive: view.decisionActive,
		decisionSectionCurrentActive: !view.decisionActive && current,
		decisionSectionStartNumber: view.startNumber,
		decisionSectionAthleteName: (view.decisionActive ? decisionBlock?.athlete?.fullName : athlete?.fullName) || '',
		decisionSectionAgeGroups: view.ageGroups,
		decisionSectionBreakText: breakText || '',
		decisionSectionBreakTimerRunning: isCountingDown(breakTimer),
		decisionSectionHideRefereeLights: !view.showRefLights && !votes.referees,
		juryDecisions: votes.jury,
		decisionSectionHideJuryLights: votes.jury.length === 0,
		juryMessage: view.juryMessage,
		dsShowStopwatch: view.stopwatchVisible
	};
}
