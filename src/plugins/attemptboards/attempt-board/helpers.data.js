/**
 * Attempt Board - Server-side data helpers
 *
 * The board is the one of OWLCMS, in one of its styles: `board` has what it shows, see owlcms-attempt-board.js. The jury card
 * and the plates gallery are those of the tracker.
 */

import { competitionHub } from '$lib/server/competition-hub.js';
import { waitingMessage } from '$lib/server/home-page-texts.js';
import { copiedAttemptBoardFiles, owlcmsAttemptBoard } from '$lib/server/owlcms-attempt-board.js';
import { isOwlcmsStyle } from '$lib/scoreboard-styles.js';
import { extractTimerAndDecisionState, extractDecisionDisplayDefaults } from '$lib/server/timer-decision-helpers.js';
import {
	adjudicationKey,
	buildJuryLabels,
	isJuryBreak,
	resolveCardSeconds,
	resolveShowJuryVotes,
	reviewLabelKey
} from '$lib/decision-display.js';
import { getJuryReview } from '$lib/server/jury-review.js';

/**
 * Get the full database state - SERVER-SIDE ONLY
 */
export function getDatabaseState() {
	return competitionHub.getDatabaseState();
}

/**
 * Get the latest UPDATE message for a specific FOP - SERVER-SIDE ONLY
 */
export function getFopUpdate(fopName = 'A') {
	return competitionHub.getFopUpdate({ fopName });
}

/**
 * Board modes from OWLCMS (mutually exclusive):
 * WAIT, INTRO_COUNTDOWN, LIFT_COUNTDOWN, LIFT_COUNTDOWN_CEREMONY, 
 * CURRENT_ATHLETE, INTERRUPTION, SESSION_DONE, CEREMONY
 */

/**
 * Check if we're in a break mode
 * @param {string} mode - Board mode from fopUpdate
 * @returns {boolean}
 */
function isBreakMode(mode) {
	return mode === 'INTERRUPTION' || 
	       mode === 'INTRO_COUNTDOWN' || 
	       mode === 'LIFT_COUNTDOWN' || 
	       mode === 'LIFT_COUNTDOWN_CEREMONY' || 
	       mode === 'SESSION_DONE' || 
	       mode === 'CEREMONY';
}

/**
 * Check if we're in a countdown break mode (showing break timer)
 * @param {string} mode - Board mode from fopUpdate
 * @returns {boolean}
 */
function isCountdownMode(mode) {
	return mode === 'INTRO_COUNTDOWN' || 
	       mode === 'LIFT_COUNTDOWN' || 
	       mode === 'LIFT_COUNTDOWN_CEREMONY';
}

/**
 * Infer the group/session name for break display
 * Mirrors OWLCMS BreakDisplay.inferGroupName()
 * @param {Object} fopUpdate - FOP update object
 * @param {Object} translations - Translation map
 * @returns {string}
 */
function inferGroupName(fopUpdate, translations) {
	const sessionName = fopUpdate?.sessionName || fopUpdate?.groupName || '';
	if (!sessionName) {
		return '';
	}
	// Use translation key "Group_number" with session name, or fallback
	const template = translations?.Group_number || translations?.['Group_number'] || '!Group_number {0}';
	return template.replace('{0}', sessionName);
}

/**
 * Infer the break message for break display
 * Mirrors OWLCMS BreakDisplay.inferMessage()
 * @param {string} breakType - Break type from fopUpdate
 * @param {string} ceremonyType - Ceremony type if applicable
 * @param {Object} translations - Translation map
 * @returns {string}
 */
function inferBreakMessage(breakType, ceremonyType, translations, mode) {
	if (!breakType && !ceremonyType) {
		return translations?.['PublicMsg.CompetitionPaused'] || '!PublicMsg.CompetitionPaused';
	}
	
	// Ceremonies overlay a break; CeremonyDone can still carry the old ceremonyType,
	// so the board mode determines whether the ceremony is active.
	if (ceremonyType && (mode === 'CEREMONY' || mode === 'LIFT_COUNTDOWN_CEREMONY' || breakType === 'CEREMONY')) {
		switch (ceremonyType) {
			case 'INTRODUCTION':
				return translations?.['BreakMgmt.IntroductionOfAthletes'] || '!BreakMgmt.IntroductionOfAthletes';
			case 'MEDALS':
				return translations?.['PublicMsg.Medals'] || '!PublicMsg.Medals';
			case 'OFFICIALS_INTRODUCTION':
				return translations?.['BreakMgmt.IntroductionOfOfficials'] || '!BreakMgmt.IntroductionOfOfficials';
		}
	}
	
	// Handle regular break types
	if (breakType) {
		switch (breakType) {
			case 'FIRST_CJ':
				return translations?.['BreakType.FIRST_CJ'] || '!BreakType.FIRST_CJ';
			case 'FIRST_SNATCH':
				return translations?.['BreakType.FIRST_SNATCH'] || '!BreakType.FIRST_SNATCH';
			case 'BEFORE_INTRODUCTION':
				return translations?.['BreakType.BEFORE_INTRODUCTION'] || '!BreakType.BEFORE_INTRODUCTION';
			case 'TECHNICAL':
				return translations?.['PublicMsg.CompetitionPaused'] || '!PublicMsg.CompetitionPaused';
			case 'JURY':
				return translations?.['PublicMsg.JuryDeliberation'] || '!PublicMsg.JuryDeliberation';
			case 'CHALLENGE':
				return translations?.['PublicMsg.CHALLENGE'] || '!PublicMsg.CHALLENGE';
			case 'GROUP_DONE':
				return translations?.['PublicMsg.GroupDone'] || '!PublicMsg.GroupDone';
			case 'MARSHAL':
				return translations?.['PublicMsg.CompetitionPaused'] || '!PublicMsg.CompetitionPaused';
			case 'CEREMONY':
				// breakType is CEREMONY but no ceremonyType - fall through to default
				break;
			default:
				return `!BreakType.${breakType}`;
		}
	}
	
	// Fallback
	return translations?.['PublicMsg.CompetitionPaused'] || '!PublicMsg.CompetitionPaused';
}

function isEnabledOption(value) {
	return value !== false && value !== 'false';
}

/**
 * The athlete under review with the attempted lift, shown during a jury or challenge break as on the OWLCMS attempt
 * board; null when unknown.
 */
function buildReview(fopName, fopUpdate, label, lang) {
	const review = getJuryReview(fopName, fopUpdate, { lang });
	if (review?.kind !== 'review') return null;
	const [lastName, ...rest] = review.athlete.fullName.split(',');
	return {
		lastName: lastName.trim(),
		firstName: rest.join(',').trim(),
		label,
		attempt: review.texts.attempt,
		weight: review.weight
	};
}

/**
 * Get formatted scoreboard data for SSR/API (SERVER-SIDE ONLY)
 */
export function getScoreboardData(fopName = 'A', options = {}, { instance = null } = {}) {
	const fopUpdate = getFopUpdate(fopName);
	const databaseState = getDatabaseState();
	
	const showPlates = isEnabledOption(options.showPlates);
	const threeDPlates = options.threeDPlates !== undefined
		? isEnabledOption(options.threeDPlates)
		: options['3DattemptBoard'] !== undefined
			? isEnabledOption(options['3DattemptBoard'])
			: isEnabledOption(options.threeD ?? true);
	const platesGallery = options.platesGallery === true
		|| options.platesGallery === 'true'
		|| options.gallery === true
		|| options.gallery === 'true';
	const showTimer = isEnabledOption(options.showTimer);
	const showDecisions = isEnabledOption(options.showDecisions);
	const lang = options.lang || options.language || 'en';
	const showJuryVotes = resolveShowJuryVotes(options.showJuryVotes, extractDecisionDisplayDefaults(fopUpdate));
	const juryCardSeconds = resolveCardSeconds(options.juryCardSeconds);
	
	// Get learning mode from environment
	const learningMode = process.env.LEARNING_MODE === 'true' ? 'enabled' : 'disabled';
	
	// Extract timer, breakTimer, decision, and displayMode using shared helpers
	const { timer, breakTimer, decision: baseDecision, displayMode } = extractTimerAndDecisionState(fopUpdate, fopName);

	// The jury card is latched by the page: it needs the judged athlete and how old the decision is
	const adjudicationReceivedAt = baseDecision?.adjudicationDecisionReceivedAt || null;
	const decision = baseDecision?.adjudicationDecision
		? { ...baseDecision, athleteFull: fopUpdate?.athleteFull || null }
		: baseDecision;
	
	// Extract mode from fopUpdate (OWLCMS board mode)
	// Values: WAIT, INTRO_COUNTDOWN, LIFT_COUNTDOWN, LIFT_COUNTDOWN_CEREMONY, 
	//         CURRENT_ATHLETE, INTERRUPTION, SESSION_DONE, CEREMONY
	const mode = fopUpdate?.mode || 'WAIT';
	const breakType = fopUpdate?.breakType || null;
	const ceremonyType = fopUpdate?.ceremonyType || null;
	
	// Get translations for break messages
	const translations = competitionHub.getTranslations({ locale: lang }) || {};
	
	if (!fopUpdate && !databaseState) {
		return {
			scoreboardName: 'Attempt Board',
			competition: { name: '', fop: fopName },
			timer,
			breakTimer,
			decision,
			displayMode,
			mode,
			breakType,
			ceremonyType,
			sessionStatus: { isDone: false },
			options: { showPlates, threeDPlates, platesGallery, showTimer, showDecisions, showJuryVotes, juryCardSeconds },
			juryLabels: buildJuryLabels(translations),
			status: 'waiting',
			message: waitingMessage(lang),
			learningMode
		};
	}

	// Get session status
	const sessionStatus = competitionHub.getSessionStatus({ fopName });

	// Extract basic competition info
	const competition = {
		name: fopUpdate?.competitionName || databaseState?.competition?.name || 'Competition',
		fop: fopName,
		state: fopUpdate?.fopState || 'INACTIVE',
		session: fopUpdate?.sessionName || '',
		sessionInfo: (fopUpdate?.sessionInfo || '').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—'),
		liftsDone: fopUpdate?.liftsDone || ''
	};

	// Session status message for breaks - now using tracker's own translations
	const inBreak = isBreakMode(mode);
	const inCountdown = isCountdownMode(mode);
	
	// Review label (jury deliberation, adjudication panel review, challenge) from OWLCMS decisionState
	const reviewKey = reviewLabelKey(decision?.decisionState);
	const reviewLabel = reviewKey ? (translations?.[reviewKey] || `!${reviewKey}`) : null;

	// Compute break titles using tracker translations (not OWLCMS fullName)
	let breakTitle = null;  // lastName during breaks (group/session name)
	let breakMessage = null;  // firstName during breaks (break type message)
	
	if (inBreak) {
		breakTitle = inferGroupName(fopUpdate, translations);
		breakMessage = inferBreakMessage(breakType, ceremonyType, translations, mode);
		if (reviewLabel && isJuryBreak(breakType)) {
			breakMessage = reviewLabel;
		}
	}

	const review = inBreak && reviewLabel && isJuryBreak(breakType)
		? buildReview(fopName, fopUpdate, reviewLabel, lang)
		: null;

	// Determine overall status
	const hasData = !!(fopUpdate || databaseState);
	const status = hasData ? 'ready' : 'waiting';
	const message = hasData ? null : waitingMessage(lang);

	return {
		scoreboardName: 'Attempt Board',
		competition,
		board: owlcmsAttemptBoard({
			fopName, fopUpdate, databaseState, translations, breakTitle, breakMessage, review, instance,
			athletes: competitionHub.getSessionAthletes({ fopName }) || [],
			style: isOwlcmsStyle(options.style) ? options.style : 'nogrid',
			options: { showPlates, threeDPlates }
		}),
		timer,
		breakTimer,
		decision,
		displayMode,
		// Board mode from OWLCMS
		mode,
		breakType,
		ceremonyType,
		// Break state helpers
		isBreak: inBreak,
		isCountdown: inCountdown,
		// Break display content (computed by tracker, not from OWLCMS fullName)
		breakTitle,      // Shows in lastName position during breaks
		breakMessage,    // Shows in firstName position during breaks
		reviewLabel,
		review,
		// Jury card: texts, identity and age (server clock) of the latest adjudicationDecision
		juryLabels: buildJuryLabels(translations),
		adjudicationKey: adjudicationKey(decision?.adjudicationDecision, adjudicationReceivedAt),
		adjudicationAgeMs: adjudicationReceivedAt ? Math.max(0, Date.now() - adjudicationReceivedAt) : 0,
		sessionStatus,
		options: { 
			showPlates, 
			threeDPlates,
			platesGallery,
			showTimer, 
			showDecisions, 
			showJuryVotes,
			juryCardSeconds
		},
		status,
		message,
		lastUpdate: fopUpdate?.lastUpdate || Date.now(),
		learningMode
	};
}

/** a copy of an instance has its own style sheets */
export const copiedFiles = copiedAttemptBoardFiles;
