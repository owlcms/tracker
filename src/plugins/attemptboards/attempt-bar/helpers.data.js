/**
 * Attempt Bar - server-side data (replica of the OWLCMS current athlete display, CurrentAthlete.java)
 *
 * One bar: start number, name, team, attempt, weight and the clock or the decision lights; underneath, the athlete's
 * results. While a jury or challenge review is under way, and for a few seconds after the jury decision, the bar shows
 * the athlete of that lift with the referee rectangles and jury circles, and the bottom row shows the review status,
 * then the verdict and its reason (tracker-core buildJuryReview, as OWLCMS LowerThirdReview).
 */

import { competitionHub } from '$lib/server/competition-hub.js';
import { extractTimerAndDecisionState } from '$lib/server/timer-decision-helpers.js';
import { extractCurrentAttempt, inferBreakMessage, inferGroupName } from '$lib/server/attempt-bar-helpers.js';
import { getJuryReview, showJuryOnScoreboard } from '$lib/server/jury-review.js';
import {
	findDecisionLift,
	findSessionAthlete,
	isLiftAttempted
} from '@owlcms/tracker-core/utils';

export function getDatabaseState() {
	return competitionHub.getDatabaseState();
}

export function getFopUpdate(fopName = 'A') {
	return competitionHub.getFopUpdate({ fopName });
}

// as on the OWLCMS page, the current attempt is highlighted but does not blink
const ATTEMPT_CLASSES = { good: 'good', bad: 'fail', current: 'current', next: 'next', request: 'request' };

function clean(value) {
	return String(value ?? '').replace(/&ndash;/g, '\u2013').replace(/&mdash;/g, '\u2014');
}

/** "1st att.", as CurrentAthlete.formatAttempt: the translations use the Java choice format for the ordinals */
function attemptText(number, lang) {
	if (!number) return '';
	return competitionHub.translate('AttemptBoard_attempt_number', lang)
		.replace(/\{0,choice,([^}]*)\}/g, (match, choices) => {
			const options = choices.split('|').map((choice) => {
				const at = choice.indexOf('#');
				return { limit: parseFloat(choice.slice(0, at)), text: choice.slice(at + 1) };
			});
			return (options.filter((option) => option.limit <= Number(number)).pop() || options[0]).text;
		})
		.replace(/\{0\}/g, number)
		.replace(/\\u([0-9a-fA-F]{4})/g, (match, code) => String.fromCharCode(parseInt(code, 16)));
}

/** an attempt cell; during a review nothing is highlighted as the next lift */
function attemptCells(attempts, review) {
	return [0, 1, 2].map((i) => {
		const attempt = attempts?.[i] || {};
		let className = ATTEMPT_CLASSES[attempt.liftStatus] || 'empty';
		if (review && (attempt.liftStatus === 'current' || attempt.liftStatus === 'next')) className = 'request';
		return { value: attempt.stringValue ?? '', className };
	});
}

/** the results row under the bar */
function resultsRow(athlete, review = false) {
	if (!athlete) return null;
	return {
		category: clean(athlete.category),
		sattempts: attemptCells(athlete.sattempts, review),
		cattempts: attemptCells(athlete.cattempts, review),
		snatchRank: athlete.snatchRank ?? '',
		cleanJerkRank: athlete.cleanJerkRank ?? '',
		total: athlete.total ?? '',
		totalRank: athlete.medalRank ?? athlete.totalRank ?? ''
	};
}

const LEGACY_CELLS = { good: 'white', bad: 'red' };

/** the referee lights of a decision, and the jury circles when the jury votes are public */
function decisionLights(decision, showJury) {
	const ds = decision?.decisionState || null;
	let refs = ds
		? (ds.refs || [])
		: [decision?.ref1, decision?.ref2, decision?.ref3].map((v) => LEGACY_CELLS[v] || 'empty');
	const single = ds ? ds.singleRef === true : decision?.isSingleReferee === true;
	if (single) refs = [refs[1] || 'empty'];
	return { decisions: refs, juryDecisions: showJury && Array.isArray(ds?.jury) ? ds.jury : [] };
}

function emptyBoard(mode) {
	return {
		mode,
		startNumber: '',
		fullName: '',
		team: '',
		lift: '',
		weight: '',
		showDecisions: false,
		down: false,
		review: false,
		decisions: [],
		juryDecisions: [],
		juryLabel: '',
		verdict: '',
		verdictText: '',
		verdictRule: '',
		athlete: null,
		expiresAt: null,
		key: null
	};
}

/** the board of the review or verdict (CurrentAthlete.publishReview) */
function reviewBoard(review, lang) {
	const a = review.athlete;
	return {
		...emptyBoard('CURRENT_ATHLETE'),
		startNumber: a.startNumber,
		fullName: a.fullName,
		team: a.teamName,
		lift: attemptText((review.liftIndex % 3) + 1, lang),
		weight: review.weight,
		showDecisions: true,
		review: true,
		decisions: review.referees,
		juryDecisions: review.jury,
		juryLabel: review.texts.status,
		verdict: review.texts.verdictClass,
		verdictText: review.texts.verdict,
		verdictRule: review.texts.rule,
		athlete: resultsRow(a, true),
		expiresAt: review.expiresAt,
		key: review.key
	};
}

/** the board of the platform (CurrentAthlete.publishState) */
function platformBoard(fopName, fopUpdate, decision, lang, showJury) {
	const mode = fopUpdate?.mode || 'WAIT';
	const board = emptyBoard(mode);
	if (!fopUpdate || mode === 'WAIT') return board;

	const athletes = competitionHub.getSessionAthletes({ fopName }) || [];
	const current = findSessionAthlete(athletes, fopUpdate.currentAthleteKey)
		|| athletes.find((a) => String(a?.classname || '').includes('current'))
		|| null;
	const groupName = inferGroupName(fopUpdate, lang);

	if (mode === 'SESSION_DONE') {
		const session = fopUpdate.sessionName || fopUpdate.groupName || '';
		board.fullName = competitionHub.translate('Group_number_done', lang).replace('{0}', session);
		board.athlete = resultsRow(current);
		return board;
	}

	if (mode !== 'CURRENT_ATHLETE') {
		board.fullName = [groupName, clean(inferBreakMessage(fopUpdate.breakType, fopUpdate.ceremonyType, lang))]
			.filter(Boolean).join(' \u2013 ');
		if (mode === 'LIFT_COUNTDOWN' || mode === 'LIFT_COUNTDOWN_CEREMONY') {
			board.weight = fopUpdate.weight || '';
		}
		board.athlete = resultsRow(current);
		return board;
	}

	const attempt = extractCurrentAttempt(fopUpdate, lang) || {};
	board.startNumber = attempt.startNumber ?? current?.startNumber ?? '';
	board.fullName = clean(attempt.fullName);
	board.team = attempt.teamName || '';
	board.lift = attemptText(attempt.attemptNumber, lang);
	board.weight = attempt.weight || '';
	board.athlete = resultsRow(current);
	if (isLiftAttempted(fopUpdate)) {
		// OWLCMS already sends the next athlete: stay on the one who lifted
		const lift = findDecisionLift(fopUpdate, athletes);
		if (lift) {
			board.startNumber = lift.athlete.startNumber ?? '';
			board.fullName = clean(lift.athlete.fullName);
			board.team = clean(lift.athlete.teamName);
			board.lift = attemptText((lift.liftIndex % 3) + 1, lang);
			board.weight = lift.weight;
			board.athlete = resultsRow(lift.athlete, true);
		}
		const down = decision?.decisionState ? decision.decisionState.down === true : decision?.down === true;
		board.showDecisions = true;
		board.down = down;
		// a decision: the referee rectangles and jury circles, as during a review
		board.review = !down;
		Object.assign(board, down ? {} : decisionLights(decision, showJury));
	}
	return board;
}

export function getScoreboardData(fopName = 'A', options = {}) {
	const fopUpdate = getFopUpdate(fopName);
	const lang = options.lang || options.language || 'en';
	const t = (key) => competitionHub.translate(key, lang);
	const { timer, breakTimer, decision } = extractTimerAndDecisionState(fopUpdate, fopName);
	const showJury = showJuryOnScoreboard(fopUpdate);
	const review = fopUpdate ? getJuryReview(fopName, fopUpdate, { lang, showJury }) : null;

	return {
		scoreboardName: 'Attempt Bar',
		competition: { name: fopUpdate?.competitionName || '', fop: fopName },
		board: platformBoard(fopName, fopUpdate, decision, lang, showJury),
		reviewBoard: review ? reviewBoard(review, lang) : null,
		timer,
		breakTimer,
		labels: {
			snatch: t('Scoreboard.Snatch'),
			cleanJerk: t('Scoreboard.Clean_and_Jerk'),
			total: t('Scoreboard.Total'),
			rank: t('Scoreboard.Rank'),
			kg: t('Scoreboard.KgSymbol').replace(/\\u00a0/g, '\u00a0'),
			waiting: t('Scoreboard.WaitingNextGroup')
		},
		status: fopUpdate ? 'ready' : 'waiting',
		lastUpdate: fopUpdate?.lastUpdate || Date.now(),
		learningMode: process.env.LEARNING_MODE === 'true' ? 'enabled' : 'disabled'
	};
}
