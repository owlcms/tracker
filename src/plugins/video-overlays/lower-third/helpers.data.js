import { competitionHub } from '$lib/server/competition-hub.js';
import { waitingMessage } from '$lib/server/home-page-texts.js';
import { getFlagUrl } from '$lib/server/flag-resolver.js';
import { extractTimerAndDecisionState } from '$lib/server/timer-decision-helpers.js';
import { getJuryReview, showJuryOnScoreboard } from '$lib/server/jury-review.js';
import {
	attemptsOf,
	buildJuryReviewLabels,
	findDecisionLift,
	findSessionAthlete,
	formatLiftLabel,
	isJuryComplete,
	isLiftAttempted
} from '@owlcms/tracker-core/utils';
import { buildCacheKey, registerCache } from '$lib/server/cache-utils.js';

// Plugin cache for lower-third
const lowerThirdCache = new Map();
registerCache(lowerThirdCache);

function decodeEntities(str) {
	if (!str) return '';
	return str
		.replace(/&ndash;/g, '–')
		.replace(/&mdash;/g, '—')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>');
}

const LIGHTS = { good: 'white', bad: 'red' };

/** 0 to 5, snatches first */
function liftIndexOf(liftTypeKey, attemptNumber) {
	return (String(liftTypeKey).toUpperCase() === 'SNATCH' ? 0 : 3) + Number(attemptNumber) - 1;
}

/** during a break: the session and its description, then the reason (OWLCMS sends "Session F1 &ndash; reason") */
function breakInfo(fopUpdate) {
	const parts = decodeEntities(fopUpdate.fullName).split(/\s+[–—]\s+/);
	const session = parts.length > 1 ? parts.shift() : fopUpdate.sessionName || '';
	return {
		session,
		description: decodeEntities(fopUpdate.sessionDescription),
		reason: parts.join(' – ')
	};
}

/** "Snatch #2", as during a review */
function attemptLabel(liftIndex, lang) {
	return formatLiftLabel(liftIndex, buildJuryReviewLabels(competitionHub.getTranslations({ locale: lang }) || {}));
}

/**
 * Every review (deliberation, panel review, challenge, discussion, vote) is the same line: its label on the left, the
 * lights of its vote on the right, empty until people vote. Only the label changes. Without the seven-person panel
 * only the jurors vote; with the jury votes hidden, or without a jury, there is the label alone.
 */
function showReviewLine(juryReview, decisionState, showJury) {
	if (juryReview?.kind !== 'review') return;
	if (!juryReview.revote) {
		const empty = (count) => Array(count).fill('empty');
		const panel = juryReview.statusKey === 'PublicMsg.AdjudicationPanelReview' || decisionState?.panelProcedure === true;
		juryReview.revote = {
			referees: empty(showJury && panel ? 3 : 0),
			jury: empty(!showJury ? 0 : panel ? 4 : decisionState?.jury?.length || 0),
			round: null
		};
	}
	// as OWLCMS ReviewLabels: a vote that opens by itself does not change the label
	juryReview.revote.labelKey = juryReview.statusKey;
	juryReview.texts.revote = juryReview.texts.status;
}

/** as the running clock (timer-logic.js) */
function clockText(millis) {
	if (!Number.isFinite(millis)) return '';
	const seconds = Math.max(0, Math.ceil(millis / 1000));
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** the six attempts, snatches first; only the current athlete has a highlighted next attempt */
function attemptCells(athlete, highlight = false) {
	return attemptsOf(athlete).map((attempt) => {
		const status = attempt?.liftStatus || 'empty';
		return {
			value: String(attempt?.stringValue ?? '').trim(),
			status: !highlight && (status === 'current' || status === 'next') ? 'request' : status
		};
	});
}

function liftInfo(lift, lang) {
	return {
		fullName: decodeEntities(lift.athlete.fullName),
		teamName: decodeEntities(lift.athlete.teamName),
		flagUrl: getFlagUrl(lift.athlete.teamName),
		weight: lift.weight,
		category: decodeEntities(lift.athlete.category),
		attempt: attemptLabel(lift.liftIndex, lang),
		attempts: attemptCells(lift.athlete),
		total: lift.athlete.total ?? ''
	};
}

/**
 * The decision on the last lift, kept by the hub until the next clock start so that the jury votes can be followed.
 * final: no jury vote is missing. None once the jury has decided on this lift, the verdict replaces it.
 */
function liftDecision(fopUpdate, athletes, decision, showJury, lang) {
	if (decision?.down) return null;
	const last = fopUpdate?.lastDecision;
	// before OWLCMS 69 there is no decisionState: the decision is known only while it is shown
	const lift = last
		? { ...last, athlete: findSessionAthlete(athletes, last.athleteKey) }
		: isLiftAttempted(fopUpdate) && decision?.visible ? findDecisionLift(fopUpdate, athletes) : null;
	if (!lift?.athlete) return null;
	const athleteKey = String(lift.athlete.athleteKey);
	const verdict = fopUpdate.adjudicationDecision;
	if (verdict && String(verdict.athleteKey) === athleteKey
		&& liftIndexOf(verdict.liftTypeKey, verdict.attemptNumber) === lift.liftIndex) return null;

	const shown = [decision.ref1, decision.ref2, decision.ref3].map((ref) => LIGHTS[ref] || 'empty');
	const jury = last?.jury || [];
	return {
		key: `${athleteKey}:${lift.liftIndex}`,
		final: isJuryComplete(jury),
		athlete: liftInfo(lift, lang),
		decisions: {
			referees: last ? last.referees : decision.isSingleReferee ? [shown[1]] : shown,
			jury: showJury ? jury : []
		}
	};
}

/**
 * The jury review or verdict shown instead of the current athlete (tracker-core buildJuryReview, as OWLCMS
 * LowerThirdReview), and the decision on the last lift with the jury circles when the jury votes are public.
 */
function juryBoards(fopUpdate, fopName, decision, lang) {
	const showJury = showJuryOnScoreboard(fopUpdate);
	const juryReview = fopUpdate ? getJuryReview(fopName, fopUpdate, { lang, showJury }) : null;
	showReviewLine(juryReview, fopUpdate?.decisionState, showJury);
	if (juryReview) {
		juryReview.athlete.attempts = attemptCells(juryReview.athlete);
		// OWLCMS sends the verdict first, and the corrected attempt only when lifting resumes
		const judged = juryReview.verdict && juryReview.athlete.attempts[juryReview.liftIndex];
		if (judged) judged.status = juryReview.verdict.good ? 'good' : 'bad';
	}
	const t = (key) => competitionHub.translate(key, lang);
	const labels = {
		// the line has the referees and the jury; OWLCMS versions without the key have the referee label only
		decisions: competitionHub.getTranslations({ locale: lang })?.Decisions || t('RefereeDecisions'),
		snatch: t('Snatch_short'),
		cleanJerk: t('Clean_and_Jerk_short'),
		total: t('Scoreboard.Total'),
		kg: t('Scoreboard.KgSymbol').replace(/\\u00a0/g, '\u00a0')
	};
	const athletes = competitionHub.getSessionAthletes({ fopName }) || [];
	const boards = {
		labels,
		juryReview,
		liftDecision: liftDecision(fopUpdate, athletes, decision, showJury, lang),
		// shown with the empty referee lights during the down signal
		juryCells: showJury ? fopUpdate?.decisionState?.jury || [] : [],
		// the clock of the lift, OWLCMS already has the one of the next athlete
		stoppedClock: clockText(fopUpdate?.stoppedClockMillis)
	};
	// OWLCMS already sends the next athlete while a decision is shown: stay on the one who lifted
	const lift = findDecisionLift(fopUpdate, athletes);
	if (lift) {
		boards.currentAthleteInfo = liftInfo(lift, lang);
	}
	return boards;
}

const DEFAULT_COLORS = { backgroundColor: '#000000', timerColor: '#fde047', breakTimerColor: '#87ceeb', weightColor: '#2597f1' };

/** colours come from the URL and end up in a style attribute: only #rrggbb is accepted */
function colorOptions(options) {
	return Object.fromEntries(Object.entries(DEFAULT_COLORS).map(([key, fallback]) =>
		[key, /^#[0-9a-f]{6}$/i.test(options[key]) ? options[key] : fallback]));
}

/** percent, 0 to 100 */
function opacityOption(value) {
	const percent = Number(value ?? 85);
	return value === '' || !Number.isFinite(percent) ? 85 : Math.min(100, Math.max(0, percent));
}

export function getScoreboardData(fopName = 'A', options = {}) {
	const fopUpdate = competitionHub.getFopUpdate({ fopName });
	const databaseState = competitionHub.getDatabaseState();
	const sessionStatus = competitionHub.getSessionStatus({ fopName });
	const learningMode = process.env.LEARNING_MODE === 'true';

	// Parse options
	const position = options.position || 'bottom-left';
	const fontSize = options.fontSize || 'medium';
	const holdSeconds = Number(options.holdSeconds ?? 8);
	const lang = options.lang || options.language || 'en';

	const colors = { ...colorOptions(options), backgroundOpacity: opacityOption(options.backgroundOpacity) };

	// Build cache key based on competition data
	const cacheKey = buildCacheKey({ fopName, includeFop: true, opts: { position, fontSize, lang, holdSeconds, ...colors } });

	if (lowerThirdCache.has(cacheKey)) {
		const cached = lowerThirdCache.get(cacheKey);
		// Always compute volatile fields (timer/decision/displayMode) fresh
		const { timer, breakTimer, decision, displayMode } = extractTimerAndDecisionState(fopUpdate, fopName);
		return {
			...cached,
			timer,
			breakTimer,
			decision,
			displayMode,
			sessionStatus,
			...juryBoards(fopUpdate, fopName, decision, lang),
			learningMode
		};
	}

	// If no data yet, return waiting state
	if (!fopUpdate && !databaseState) {
		return {
		competition: { name: waitingMessage(lang), fop: fopName },
		currentAthleteInfo: null,
		timer: { state: 'stopped', timeRemaining: 0, duration: 0, initialWarningMillis: -1, finalWarningMillis: -1 },
		breakTimer: { state: 'stopped', timeRemaining: 0, duration: 300000 },
		decision: { visible: false, isSingleReferee: false, ref1: null, ref2: null, ref3: null },
		displayMode: 'none',
		sessionStatus: { isDone: false, sessionName: '', lastActivity: 0 },
		status: 'waiting',
		options: { position, fontSize, holdSeconds, ...colors }
	};
	}

	// Extract competition info
	const competition = {
		name: fopUpdate?.competitionName || databaseState?.competition?.name || 'Competition',
		fop: fopName
	};

	// Extract current athlete info
	let currentAthleteInfo = null;
	
	const inBreak = fopUpdate?.mode === 'INTERRUPTION' || fopUpdate?.fopState === 'BREAK';
	if (inBreak && fopUpdate?.fullName && (fopUpdate.mode === 'INTERRUPTION' || !sessionStatus.isDone)) {
		const info = breakInfo(fopUpdate);
		currentAthleteInfo = {
			fullName: info.reason,
			teamName: '',
			flagUrl: null,
			weight: '',
			break: info
		};
	} else if (fopUpdate?.fullName && !sessionStatus.isDone && fopUpdate?.mode !== 'INTERRUPTION') {
		// Normal mode: use fullName from fopUpdate (athlete info)
		// attempt: only when an athlete is announced; the other modes show a message
		const lifting = !fopUpdate.mode || fopUpdate.mode === 'CURRENT_ATHLETE';
		const athlete = findSessionAthlete(competitionHub.getSessionAthletes({ fopName }) || [], fopUpdate.currentAthleteKey);
		currentAthleteInfo = {
			fullName: decodeEntities(fopUpdate.fullName),
			teamName: decodeEntities(fopUpdate.teamName),
			flagUrl: fopUpdate.flagUrl || fopUpdate.flagURL || getFlagUrl(fopUpdate.teamName),
			weight: fopUpdate.weight || '',
			category: decodeEntities(athlete?.category || fopUpdate.categoryName),
			attempt: lifting && fopUpdate.attemptNumber ? attemptLabel(liftIndexOf(fopUpdate.liftTypeKey, fopUpdate.attemptNumber), lang) : '',
			attempts: attemptCells(athlete, true),
			total: athlete?.total ?? ''
		};
	}

	// Extract timer, break timer, decision, and display mode using shared helper
	const { timer, breakTimer, decision, displayMode } = extractTimerAndDecisionState(fopUpdate, fopName);

	const result = {
		competition,
		currentAthleteInfo,
		timer,
		breakTimer,
		decision,
		displayMode,
		sessionStatus,
		...juryBoards(fopUpdate, fopName, decision, lang),
		status: 'ready',
		options: { position, fontSize, holdSeconds, ...colors }
	};

	// Cache result (exclude volatile fields)
	lowerThirdCache.set(cacheKey, {
		competition,
		currentAthleteInfo,
		sessionStatus,
		status: 'ready',
		options: { position, fontSize, holdSeconds, ...colors }
	});

	if (lowerThirdCache.size > 3) {
		const firstKey = lowerThirdCache.keys().next().value;
		const expiredEntry = lowerThirdCache.get(firstKey);
		if (expiredEntry) {
			if (expiredEntry.currentAthleteInfo) expiredEntry.currentAthleteInfo = null;
		}
		lowerThirdCache.delete(firstKey);
	}

	return result;
}
