/**
 * The data of the attempt board of OWLCMS (AttemptBoard.js), with the rules of AbstractAttemptBoard.java. The clocks and the
 * lights change between two updates: the page makes them, see board-state.js.
 */

import { findDecisionLift, findSessionAthlete, formatLiftLabel } from '@owlcms/tracker-core/utils';
import { RESPONSIVE_THEME } from '../scoreboard-themes.js';
import { isJuryBreak } from '../decision-display.js';
import { platesHtml } from '../plates.js';
import { getFlagUrl, getPictureUrl } from './flag-resolver.js';
import { sheetAddresses, usedTheme } from './board-themes.js';
import { className, formatText, isTrue } from './owlcms-board.js';
import { hasFeatureSwitch } from './standard-scoreboard-helpers.js';

const ELEMENT = 'attempt-board-template';

/**
 * With the theme that adapts to the screen, the board is the same, in the colors of the other scoreboards: see CurrentAttemptBar.svelte.
 * The style sheets set the variables on every element.
 */
const RESPONSIVE_COLORS = `
* {
	--pageBackgroundColor: #000;
	--attemptBoardBackgroundColor: #000;
	--pageTextColor: #fff;
	--startNumberBoxColor: #fbbf24;
	--athleteAttemptWeightColor: #4ade80;
	--athleteTimerColor: #4ade80;
	--breakTimerColor: #00d4d4;
	--downColor: #4ade80;
}
.attemptBoard .teamName { color: #cbd5f5; }
.attemptBoard .attempt { color: #aaa; }`;

const image = (url) => (url ? `<img src='${url.replace(/'/g, '%27')}'>` : '');

const isDone = (attempt) => attempt?.liftStatus === 'good' || attempt?.liftStatus === 'bad';
const attemptsDone = (athlete) => [...(athlete.sattempts || []), ...(athlete.cattempts || [])].filter(isDone).length;

/** AbstractAttemptBoard.computeTeamName: with a feature switch, the team has the additional information of the athlete */
function teamName(athlete, { databaseState, translations }) {
	const team = athlete.teamName || '';
	const pattern = translations['AttemptBoard.TeamFormat'];
	if (!pattern || !hasFeatureSwitch(databaseState, 'customTeamName')) return team;
	const [custom1, custom2] = [athlete.custom1, athlete.custom2].map((value) => String(value ?? '').trim());
	return formatText(pattern, (custom1 ? 1 : 0) + (custom2 ? 2 : 0), team, custom1, custom2);
}

/** AbstractAttemptBoard.addAthleteIdentity */
function identity(athlete, context) {
	const [last, ...rest] = String(athlete.fullName || '').split(',');
	const lastName = last.trim().toUpperCase();
	const firstName = rest.join(',').trim();
	// EligibleForIndividualRankingStatus.getCode, for those who are out of competition
	const status = String(athlete.individualEligibilityStatus || '');
	const code = status.startsWith('OOC') ? context.translations[status === 'OOC_INVITED' ? 'Results.Guest' : 'Results.Extra'] : '';
	return {
		lastName,
		firstName: code ? context.translate('Attempt.NameWithCode', firstName, code).trim() : firstName,
		teamName: teamName(athlete, context),
		...(lastName.length > 18 ? {
			nameSizeOverride: 'font-size: 8vh; line-height: 8vh; text-wrap: balance; text-overflow: hidden',
			firstNameSizeOverride: 'font-size: 8vh; line-height: 12vh; text-wrap: wrap; text-overflow: hidden'
		} : {})
	};
}

/** AbstractAttemptBoard.addRecordState. Before OWLCMS 70, the records themselves are not known. */
function records({ recordKind, recordList }, sameAthlete, { databaseState, translate }) {
	const recordBroken = recordKind === 'new';
	// while a decision is shown, an attempt is that of the next athlete
	const recordAttempt = recordKind === 'attempt' && sameAthlete;
	if (!(recordBroken || recordAttempt) || hasFeatureSwitch(databaseState, 'disableRecordHighlight')) return {};
	const list = Array.isArray(recordList) ? recordList : [];
	const names = list.map(({ recordName, recordLift, ageGrp, bwCatString }) => [recordName, translate(`Record.${recordLift}`), ageGrp, bwCatString].filter(Boolean).join(' '));
	const count = Math.max(1, list.length);
	return {
		recordAttempt,
		recordBroken,
		recordMessage: [translate(recordBroken ? 'Scoreboard.NewRecord(s)' : 'Scoreboard.RecordAttempt(s)', count), names.join(', ')].filter(Boolean).join(' \u2013 '),
		recordMessageSpeed: 5 + count * 5
	};
}

/** What the board shows, as OWLCMS makes it: see AttemptBoardState.java. The page adds what depends on the clocks and the lights. */
function boardState({ fopUpdate, athletes, options, breakTitle, breakMessage, review }, context) {
	const { databaseState, translations, translate } = context;
	const { breakType = null, ceremonyType = null } = fopUpdate;
	const mode = fopUpdate.mode || 'WAIT';
	// all of them, because the component does not expect any to be absent
	const state = (more) => ({
		mode, breakType: breakType || '', competitionName: '',
		lastName: '', firstName: '', nameSizeOverride: '', firstNameSizeOverride: '', teamName: '', teamFlagImg: '', athleteImg: '',
		startNumber: '', category: '', attempt: '', weight: '', platesHtml: '',
		recordAttempt: false, recordBroken: false, recordMessage: '', recordMessageSpeed: 0,
		reviewAttempt: '', reviewMessage: '', ...more
	});
	const waiting = () => state({ mode: 'WAIT', competitionName: fopUpdate.competitionName || databaseState?.competition?.name || '' });
	const sessionDone = () => state({ mode: 'SESSION_DONE', lastName: fopUpdate.sessionName ? translate('Group_number_done', fopUpdate.sessionName) : '' });

	const current = findSessionAthlete(athletes, fopUpdate.currentAthleteKey)
		|| athletes.find((athlete) => athlete?.classname?.includes('current')) || null;
	const number = Number(fopUpdate.attemptNumber) || 0;
	const liftIndex = number ? (String(fopUpdate.liftTypeKey || '').toUpperCase() === 'SNATCH' ? 0 : 3) + ((number - 1) % 3) : -1;
	const plates = (weight) => (options.showPlates
		? platesHtml(Number(weight) || 0, parseInt(fopUpdate.barWeight, 10) || 0,
			fopUpdate.platformEquipment && { ...fopUpdate.platformEquipment, useCollars: isTrue(fopUpdate.useCollars) },
			{ lightBar: isTrue(fopUpdate.lightBarInUse), threeD: options.threeDPlates })
		: '');
	const requested = () => {
		const weight = parseInt(fopUpdate.weight, 10) || 0;
		return current ? {
			category: current.category || '', attempt: formatLiftLabel(liftIndex, translations),
			weight: weight > 0 ? String(weight) : '', platesHtml: plates(weight)
		} : {};
	};

	switch (mode) {
		case 'WAIT':
			return waiting();
		case 'CURRENT_ATHLETE': {
			// OWLCMS already sends the next athlete while a decision is shown: stay on the one who lifted
			const lift = findDecisionLift(fopUpdate, athletes);
			const athlete = lift?.athlete || current;
			if (!athlete) return waiting();
			if (!lift && attemptsDone(athlete) >= 6) return sessionDone();
			const shown = lift
				? { category: athlete.category || '', attempt: formatLiftLabel(lift.liftIndex, translations), weight: String(lift.weight || ''), platesHtml: plates(lift.weight) }
				: requested();
			if (!shown.weight) return waiting();
			return state({
				...identity(athlete, context), ...shown,
				startNumber: athlete.startNumber ?? '',
				teamFlagImg: image(getFlagUrl(athlete.teamName, true)),
				athleteImg: image(getPictureUrl(athlete.membership, true)),
				...records(fopUpdate, athlete === current, context)
			});
		}
		case 'SESSION_DONE':
			return current && attemptsDone(current) < 6 ? state({ lastName: breakTitle, firstName: translate('PublicMsg.GroupDone') }) : sessionDone();
		case 'CEREMONY':
		case 'LIFT_COUNTDOWN_CEREMONY':
			// no session name: the medals can be those of a session other than the one of the countdown
			return state(ceremonyType ? { lastName: breakMessage } : { lastName: breakTitle, firstName: breakMessage });
		default: {
			if (isJuryBreak(breakType)) {
				const athlete = review && findSessionAthlete(athletes, fopUpdate.decisionState?.athleteKey);
				return state({
					...(athlete ? { ...identity(athlete, context), reviewAttempt: review.attempt, weight: review.weight } : {}),
					reviewMessage: breakMessage
				});
			}
			return state({ lastName: breakTitle, firstName: breakMessage, ...requested() });
		}
	}
}

/**
 * What the page needs for the board.
 * @param {object} board
 * @param {string} board.fopName
 * @param {object} board.fopUpdate the last update of the platform
 * @param {object[]} board.athletes those of the session
 * @param {object} board.databaseState
 * @param {Record<string, string>} board.translations
 * @param {{ showPlates: boolean, threeDPlates: boolean }} board.options
 * @param {string} board.theme one of those of OWLCMS, or of the user, or the one that adapts to the screen
 * @param {string} [board.place] the folder of the style: see placeOf
 * @param {string} board.breakTitle the session, during a break
 * @param {string} board.breakMessage what the break is for
 * @param {object} [board.review] the lift under review
 * @param {object} [board.instance] the instance of the plugin, which can have its own style sheets
 * @returns {{ element: string, properties: object, colorRules: string, state: object, waitingBreak: object }}
 */
export function owlcmsAttemptBoard({ fopName, theme, place = 'css', instance, databaseState, translations, ...data }) {
	const fopUpdate = data.fopUpdate || {};
	// some texts have the code of the space instead of the space
	const translate = (key, ...values) => formatText(translations[key] ?? key, ...values).replace(/\\u00a0/g, '\u00a0');
	const sheets = sheetAddresses(ELEMENT, theme, place, instance);
	return {
		element: ELEMENT,
		properties: {
			stylesDir: `${usedTheme(theme)}/${place}`,
			sheetAddresses: sheets,
			platformName: className(fopName),
			kgSymbol: translate('KgSymbol'),
			colorOverride: '',
			t: { WaitingNextGroup: translate('Scoreboard.WaitingNextGroup') }
		},
		// not over the style sheets that the user has for this scoreboard only
		colorRules: theme === RESPONSIVE_THEME && place === 'css' && !sheets ? RESPONSIVE_COLORS : '',
		state: boardState({ ...data, fopUpdate }, { databaseState, translations, translate }),
		// what the clock of the break shows when its countdown is not running
		waitingBreak: { indefinite: isTrue(fopUpdate.indefiniteBreak), millis: Number(fopUpdate.breakMillisRemaining) || 0 }
	};
}
