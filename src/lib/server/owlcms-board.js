/**
 * The data of the results boards of OWLCMS (src/lib/owlcms-board), for the styles of the standard scoreboards that are those
 * of OWLCMS. The ranks and the scores are always those that OWLCMS has computed and sent. A board is the component of OWLCMS itself, so what is made here are the properties that OWLCMS gives it, with
 * the same rules: see BaseResults, Results, ResultsLiftingOrder, ResultsRankings,
 * ResultsMultiRanks and ResultsStartList in app.owlcms.displays.scoreboard. The medals are in owlcms-medals.js.
 *
 * The clocks, the lights and the decision section change between two updates: the page makes them, see board-state.js.
 */

import { formatMessage, formatRankDisplay, isMedalist, medalLiftsForChampionship, getDefaultMedalChampionship } from '@owlcms/tracker-core/utils';
import { competitionHub } from './competition-hub.js';
import { inferBreakMessage, inferGroupName, isBreakMode } from './attempt-bar-helpers.js';
import {
	ageGroupColumns, buildRankContext, extractLeaders, getAthleteEntries, getLeadersHeader, hasFeatureSwitch, localizeEntryRanks, resolveFlagUrl
} from './standard-scoreboard-helpers.js';
import { isOwlcmsStyle } from '../scoreboard-styles.js';
import { columnProperties, columnRules, displayName, sizes } from './owlcms-display-options.js';
import { ownStyleSheets, withStyleSheets } from './instance-style-sheets.js';

// Competition.SHORT_TEAM_LENGTH
const SHORT_TEAM_LENGTH = 6;

/** What is different for each scoreboard. `boardClass` is a class of the board, which the style sheets use, and `element` its component. */
const BOARDS = {
	'session-results': { boardClass: 'Results', source: 'startOrder' },
	'lifting-order': { boardClass: 'ResultsLiftingOrder', source: 'liftingOrder', titleKey: 'Scoreboard.LiftingOrder' },
	rankings: { boardClass: 'ResultsRankingOrder', source: 'startOrder', titleKey: 'Scoreboard.RankingOrder', ranking: true },
	'multi-age-groups': { boardClass: 'ResultsMultiRanks', source: 'startOrder', element: 'resultsfull-template', ageGroupRanks: true },
	'start-list': { boardClass: 'ResultsStartList', source: 'startOrder', element: 'startlist-template', titleKey: 'Scoreboard.StartList', titleEnd: ' \u2013 ' }
};

const RESULTS_ELEMENT = 'results-template';

/** What is different for each style, in BaseResults: `isPublicDisplay`, `isVideo`, the size of the text and the width of the teams */
export const STYLES = {
	nogrid: { publicDisplay: false, video: false, sizeOverride: '', twOverride: '' },
	grid: { publicDisplay: false, video: false, sizeOverride: '', twOverride: '' },
	public: { publicDisplay: true, video: false, sizeOverride: ' --tableFontSize:1.35em;', twOverride: '' },
	transparent: { publicDisplay: false, video: true, sizeOverride: ' --tableFontSize:1.35em;', twOverride: '--clubWidth:9em;' }
};

/** A text with values, as in Java: formatMessage, and the choices such as {0,choice,0#none|1#one|1<{0} done} */
export function formatText(pattern, ...values) {
	const text = String(pattern ?? '').replace(/\{(\d+),\s*choice,((?:[^{}]|\{\d+\})*)\}/g, (_, index, choices) => {
		const value = Number(values[index]);
		let chosen = null;
		for (const choice of choices.split('|')) {
			const [, limit, sign, result] = /^\s*(-?[\d.]+)\s*([#<\u2264])([\s\S]*)$/.exec(choice) || [];
			if (limit === undefined) continue;
			if (chosen === null || (sign === '<' ? value > Number(limit) : value >= Number(limit))) chosen = result;
		}
		return chosen ?? '';
	});
	return formatMessage(text, ...values);
}

const isDone = (attempt) => attempt?.liftStatus === 'good' || attempt?.liftStatus === 'bad';
const countDone = (attempts) => (attempts || []).filter(isDone).length;
const snatchesDone = (entry) => countDone(entry.sattempts);
const cleanJerksDone = (entry) => countDone(entry.cattempts);
const attemptsDone = (entry) => snatchesDone(entry) + cleanJerksDone(entry);

/** AthleteSorter.isSnatchDone: the clean and jerk is counted once all the snatches are done, or someone has a clean and jerk */
function isSnatchDone(entries) {
	if (entries.length === 0) return false;
	return entries.some((entry) => (entry.cattempts || []).some((attempt) => attempt?.liftStatus === 'good'))
		|| entries.reduce((sum, entry) => sum + snatchesDone(entry), 0) >= entries.length * 3;
}

const HIGHLIGHTS = { current: ' current blink', next: ' next' };

/** a lift, as BaseResults.getAttemptsJson does it */
function boardAttempt(attempt, highlighted) {
	const value = String(attempt?.stringValue ?? '').trim();
	switch (attempt?.liftStatus) {
		case 'good':
			return { liftStatus: 'good', stringValue: value };
		case 'bad':
			return { liftStatus: 'fail', stringValue: ['', '-', '0'].includes(value) ? '-' : `(${value.replace(/^-|^\((.*)\)$/, '$1')})` };
		case 'request':
		case 'current':
		case 'next':
			return { liftStatus: 'request', className: (highlighted && HIGHLIGHTS[attempt.liftStatus]) || '', stringValue: value };
		default:
			return { liftStatus: 'empty', stringValue: '' };
	}
}

const isOutOfCompetition = (entry) => String(entry.individualEligibilityStatus || '').startsWith('OOC');

/** A row of the board. `medals` has the class of the medals won, for the rankings of a category that is finished. */
export function boardRow(entry, { category, highlighted, anyFlag, medals = {}, abbreviated = false, translate }) {
	const teamName = entry.teamName || '';
	const fullName = displayName(entry, abbreviated, translate);
	const flag = resolveFlagUrl(entry);
	// OWLCMS sends the class without its first space
	const highlight = highlighted && entry.classname ? ` ${entry.classname.trim()}` : '';
	const text = (value) => value ?? '';
	return {
		startNumber: text(entry.startNumber),
		fullName: isOutOfCompetition(entry) && fullName ? translate('Scoreboard.Extra/Invited', fullName) : fullName,
		classname: highlight + (isOutOfCompetition(entry) ? ' outOfCompetition' : ''),
		category,
		subCategory: text(entry.subCategory),
		yearOfBirth: text(entry.yearOfBirth),
		age: text(entry.age),
		bodyWeight: text(entry.bodyWeight),
		custom1: text(entry.custom1),
		custom2: text(entry.custom2),
		teamName,
		flagURL: flag ? `<img src='${flag.replace(/'/g, '%27')}'>` : '',
		flagClass: anyFlag ? (flag && teamName.length > SHORT_TEAM_LENGTH ? 'flags longTeam' : 'flags') : 'noflags',
		sattempts: [0, 1, 2].map((index) => boardAttempt(entry.sattempts?.[index], highlighted)),
		cattempts: [0, 1, 2].map((index) => boardAttempt(entry.cattempts?.[index], highlighted)),
		bestSnatch: text(entry.bestSnatch),
		bestCleanJerk: text(entry.bestCleanJerk),
		total: text(entry.total),
		entryTotal: Number(entry.entryTotal) > 0 ? String(entry.entryTotal) : '-',
		snatchRank: text(entry.snatchRank),
		cleanJerkRank: text(entry.cleanJerkRank),
		medalRank: text(entry.medalRank ?? entry.totalRank),
		snatchMedal: medals.snatch || '',
		cleanJerkMedal: medals.cleanJerk || '',
		medalHighlight: medals.medal || '',
		medalScore: text(entry.medalScore),
		medalKgTop: text(entry.medalKgTop),
		medalKgUp: text(entry.medalKgUp),
		sinclair: text(entry.sinclair),
		sinclairRank: text(entry.sinclairRank)
	};
}

const categoryKey = (entry) => entry.categoryCode || entry.category || '';

/** BaseResults.appendSubCategorySuffix: the B group is shown when a category has nobody of its A group in the session */
function categoryNames(entries) {
	const secondary = new Map();
	const isSecondary = ({ subCategory }) => Boolean(subCategory?.trim()) && subCategory.trim().toUpperCase() !== 'A';
	for (const entry of entries) secondary.set(categoryKey(entry), (secondary.get(categoryKey(entry)) ?? true) && isSecondary(entry));
	return (entry) => (secondary.get(categoryKey(entry)) ? `${entry.category} ${entry.subCategory}` : entry.category || '');
}

/** whether there is a separator before an athlete, for the order of the start numbers: BaseResults.getSeparatorPredicate */
function separatesCategories(rankContext, databaseState) {
	const byAgeGroup = databaseState?.competition?.displayByAgeGroup === true;
	return (entry, previous) => {
		if (!previous) return true;
		const category = rankContext.categoryByCode.get(entry.categoryCode);
		const other = rankContext.categoryByCode.get(previous.categoryCode);
		const allBodyWeights = category?.minimumWeight < 10 && category?.maximumWeight > 900;
		if (byAgeGroup || allBodyWeights || !category || !other) return categoryKey(entry) !== categoryKey(previous);
		// the same body weight category in another age group stays with the first one
		return category.maximumWeight > other.maximumWeight;
	};
}

/** the same for the lifting order: those who have finished the snatch, then those who have finished */
function separatesLifts(entry, previous) {
	if (!previous) return true;
	const done = attemptsDone(entry);
	const before = attemptsDone(previous);
	return (before < 3 && done === 3) || (before < 6 && done >= 6);
}

const separatesRankings = (entry, previous) => !previous || categoryKey(entry) !== categoryKey(previous);

/** ResultsRankings.getOrder: by category, then by the rank for the lift in progress */
function inRankingOrder(entries, { multiMedal, sessionDone }) {
	const cleanJerkStarted = isSnatchDone(entries) || entries.some((entry) => cleanJerksDone(entry) > 0);
	const field = sessionDone || (cleanJerkStarted && !multiMedal) ? 'rawMedalRank' : cleanJerkStarted ? 'rawCleanJerkRank' : 'rawSnatchRank';
	const sortKey = (entry) => {
		const rank = Number(entry[field] ?? 0);
		return rank > 0 ? rank : Number.MAX_SAFE_INTEGER - (rank === 0 ? 1 : 0);
	};
	const categories = [...new Set(entries.map(categoryKey))];
	return entries.map((entry, position) => ({ entry, position })).sort((a, b) => categories.indexOf(categoryKey(a.entry)) - categories.indexOf(categoryKey(b.entry))
		|| sortKey(a.entry) - sortKey(b.entry) || a.position - b.position).map(({ entry }) => entry);
}

/** ResultsRankings.applyMedalClasses: the medals of a category are shown once all its athletes have finished */
function medalsOf(entries, rankContext, databaseState) {
	const inProgress = new Set(entries.filter((entry) => attemptsDone(entry) < 6 && entry.eligibleForIndividualRanking !== false).map(categoryKey));
	return (entry) => {
		if (inProgress.has(categoryKey(entry))) return {};
		const category = rankContext.categoryByCode.get(entry.categoryCode) || null;
		const medal = (rankingType, rank) => (isMedalist({ rank, rankingType, athlete: entry, category, database: databaseState }) ? `medal${rank}` : '');
		return {
			snatch: medal('snatch', entry.rawSnatchRank),
			cleanJerk: medal('cleanJerk', entry.rawCleanJerkRank),
			medal: medal('medal', entry.rawMedalRank)
		};
	};
}

/** whether the championship of a category gives medals for each lift */
function hasLiftMedals(entry, databaseState) {
	const ageGroup = (databaseState?.ageGroups || []).find(({ categories }) => (categories || []).some(({ code }) => code === entry?.categoryCode));
	const championship = (databaseState?.championships || []).find(({ name }) => name === ageGroup?.championshipName);
	return medalLiftsForChampionship(championship, getDefaultMedalChampionship(databaseState)).snatch;
}

/** the texts of the board, by the end of their key: BaseResults.setTranslationMap */
export function boardTexts(databaseState, lang) {
	const prefix = 'Scoreboard.';
	const texts = competitionHub.getTranslations({ locale: lang }) || {};
	return {
		...Object.fromEntries(Object.entries(texts).filter(([key]) => key.startsWith(prefix)).map(([key, text]) => [key.slice(prefix.length), text])),
		ScoringTitle: competitionHub.translate('Score', lang),
		...(hasFeatureSwitch(databaseState, 'medalistsAsLeaders') ? {} : { Leaders: getLeadersHeader(databaseState, lang) })
	};
}

export const isTrue = (value) => value === true || value === 'true';
// an option that the address of the page or the settings do not have is that of the scoreboard of OWLCMS
export const isOn = (option, otherwise) => (option === undefined || option === null || option === '' || option === 'auto' ? otherwise : isTrue(option));

/** CSSUtils.sanitizeCSSClassName */
export const className = (name) => String(name || '').replace(/[^a-zA-Z0-9-_]/g, '').replace(/^(?=\d)/, '_');

/** the logos of the competition are asked once: the board has those that OWLCMS comes with until they are received */
let logosRequested = false;
export function competitionLogos() {
	if (competitionHub.logosLoaded) return true;
	if (!logosRequested) {
		logosRequested = true;
		Promise.resolve(competitionHub.ensurePluginPreconditions?.(['logos_zip'])).catch(() => {}).finally(() => { logosRequested = false; });
	}
	return false;
}

/**
 * What the page needs for the board.
 * @param {'session-results'|'lifting-order'|'rankings'|'multi-age-groups'|'start-list'} type
 * @param {string} fopName
 * @param {object} options those of the scoreboard; `style` is one of those of OWLCMS
 * @param {object} [instance] the instance of the plugin, which can have its own style sheets
 * @returns {{ element: string, properties: object, attributes: object, columnRules: string, waitingBreak: object, logos: boolean }}
 */
export function owlcmsBoard(type, fopName, options = {}, instance = null) {
	const { element = RESULTS_ELEMENT, boardClass, source, titleKey, titleEnd = ': ', ranking = false, ageGroupRanks = false } = BOARDS[type];
	const { publicDisplay, video } = STYLES[options.style];
	const abbreviated = isTrue(options.abbreviatedName);
	// the audience, in the venue or not, as opposed to the warmup area
	const forAudience = publicDisplay || video;
	const lang = options.lang || options.language || 'en';
	const translate = (key, ...values) => formatText(competitionHub.translate(key, lang), ...values);

	const fopUpdate = competitionHub.getFopUpdate({ fopName }) || {};
	const databaseState = competitionHub.getDatabaseState();
	const rankContext = buildRankContext(databaseState, lang);
	const medalistsAsLeaders = hasFeatureSwitch(databaseState, 'medalistsAsLeaders');

	const mode = fopUpdate.mode || 'WAIT';
	const inBreak = isBreakMode(mode);
	const { breakType = null, ceremonyType = null } = fopUpdate;
	const sessionDone = mode === 'SESSION_DONE' || breakType === 'GROUP_DONE';
	const medalCeremony = ceremonyType === 'MEDALS';

	const inOrder = getAthleteEntries(source, fopName, fopUpdate).filter((entry) => entry && !entry.isSpacer)
		.map((entry) => localizeEntryRanks(entry, rankContext));
	const multiMedal = isTrue(fopUpdate.showLiftRanks);
	const entries = ranking ? inRankingOrder(inOrder, { multiMedal, sessionDone }) : inOrder;
	const currentKey = String(fopUpdate.currentAthleteKey ?? '');
	const current = entries.find((entry) => String(entry.athleteKey ?? entry.key) === currentKey);

	// nothing blinks while the decision is shown, nor for the public during a ceremony
	const highlighted = fopUpdate.fopState !== 'DECISION_VISIBLE' && !(publicDisplay && fopUpdate.fopState === 'BREAK' && ceremonyType);
	const anyFlag = entries.some((entry) => resolveFlagUrl(entry));
	const separated = ranking ? separatesRankings : type === 'lifting-order' ? separatesLifts : separatesCategories(rankContext, databaseState);
	const categoryName = categoryNames(entries);
	const medals = ranking ? medalsOf(entries, rankContext, databaseState) : () => ({});
	// BaseResults.updateGroupInfo
	const sessionName = fopUpdate.sessionName || '';
	const columns = ageGroupRanks ? ageGroupColumns(entries, sessionName, { rankContext, databaseState, absent: '&nbsp;', inProgress: '&ndash;' }) : null;
	const row = (entry, more) => ({ ...boardRow(entry, { anyFlag, abbreviated, translate, ...more }), ...columns?.ranksOf(entry) });
	const athletes = entries.flatMap((entry, index) => [
		...(separated(entry, entries[index - 1]) ? [{ isSpacer: true }] : []),
		row(entry, { category: categoryName(entry), highlighted, medals: medals(entry) })
	]);

	// BaseResults.computeLeaders
	const beforeSession = medalistsAsLeaders && fopUpdate.fopState === 'BREAK' && ['BEFORE_INTRODUCTION', 'FIRST_SNATCH'].includes(breakType);
	const scoreMedals = Boolean(current?.medalScore);
	let leading = beforeSession || (sessionDone && !scoreMedals) ? [] : extractLeaders(fopUpdate, rankContext).filter((leader) => !leader.isSpacer);
	if (!medalistsAsLeaders && !hasLiftMedals(current, databaseState)) leading = leading.filter((leader) => parseInt(leader.total, 10) > 0);
	const leaderCategory = categoryNames(leading);
	const leaders = leading.map((leader) => row(leader, { category: leaderCategory(leader), highlighted: false }));
	const showLeaders = isOn(options.showLeaders, !ranking);
	const showRecords = isOn(options.showRecords, !ranking);

	const wideTeams = [...entries, ...leading].some((entry) => (entry.teamName || '').trim().length > SHORT_TEAM_LENGTH);

	const description = String(fopUpdate.sessionDescription || '').trim();
	const countCleanJerk = isSnatchDone(entries);
	const liftsDone = entries.reduce((sum, entry) => sum + (countCleanJerk ? cleanJerksDone(entry) : snatchesDone(entry)), 0);
	const countedLift = competitionHub.translate(countCleanJerk ? 'Clean_and_Jerk' : 'Snatch', lang);
	const groupInfo = sessionDone ? description || '\u00a0'
		: description ? translate('Scoreboard.DescriptionLiftTypeFormat', description, countedLift)
			: translate('Scoreboard.GroupLiftType', sessionName, countedLift);

	const breakMessage = inBreak ? inferBreakMessage(breakType, ceremonyType, lang) : '';
	const breakTitle = [inferGroupName(fopUpdate, lang), breakMessage].filter(Boolean).join(' &ndash; ');
	const attemptNumber = Number(fopUpdate.attemptNumber) || 0;
	const recordKind = fopUpdate.recordKind || 'none';
	const currentName = current ? displayName({ ...current, fullName: fopUpdate.fullName || '' }, abbreviated, translate) : fopUpdate.fullName || '';
	const showMedalScore = isTrue(fopUpdate.showMedalScore);

	return {
		element,
		attributes: {
			...(ranking ? { 'ranking-order': 'true' } : {}),
			...(ranking && forAudience ? { 'always-category-header': 'true' } : {})
		},
		properties: {
			stylesDir: options.style,
			ownSheets: ownStyleSheets(instance, options.style),
			scoreboardType: boardClass,
			platformName: className(fopName),
			darkMode: 'dark',
			teamWidthClass: wideTeams ? 'wideTeams' : 'narrowTeams',
			...sizes(STYLES[options.style], options),
			colorOverride: '',
			video,
			t: boardTexts(databaseState, lang),

			competitionName: fopUpdate.competitionName || databaseState?.competition?.name || '',
			currentAttempt: isOn(options.showCurrentAttempt, !forAudience),
			startNumber: fopUpdate.startNumber ?? '',
			fullName: inBreak ? breakTitle : currentName,
			teamName: inBreak ? '' : fopUpdate.teamName || '',
			attempt: inBreak || !attemptNumber ? '' : translate('AttemptBoard_attempt_number', ((attemptNumber - 1) % 3) + 1),
			weight: inBreak && ceremonyType ? '' : fopUpdate.weight ?? '',
			displayType: titleKey ? `${competitionHub.translate(titleKey, lang)}${titleEnd}` : '',
			groupInfo: sessionName ? groupInfo : '',
			groupDescription: description || (sessionName ? translate('Group_number', sessionName) : ''),
			liftsDone: sessionDone || forAudience || !sessionName ? '' : ` \u2013 ${translate('Scoreboard.AttemptsDone', liftsDone)}`,
			medalCeremony,
			hideBreakTimer: sessionDone || ceremonyType === 'INTRODUCTION' || medalCeremony,

			athletes,
			resultLines: athletes.length + 1,
			showCategoryHeaders: ranking,
			...(columns ? { ageGroups: columns.names, nbRanks: String(columns.names.length), showTotalRanks: true } : {}),
			showTotal: true,
			showBest: true,
			showBodyWeight: isTrue(fopUpdate.showBodyWeight),
			showLiftRanks: multiMedal,
			showMedalScore,
			showMedalKgTop: showMedalScore && isOn(options.showKgLeader, isTrue(fopUpdate.showKgLeader)),
			showMedalKgUp: showMedalScore && isOn(options.showKgDelta, isTrue(fopUpdate.showKgDelta)),
			medalScoringName: fopUpdate.medalScoringName || '',
			scoringName: fopUpdate.scoringName || '',
			showSinclair: isTrue(fopUpdate.showSinclair),
			showSinclairRank: isTrue(fopUpdate.showSinclairRank),
			...columnProperties(options),

			leaders: leaders.length > 0 ? leaders : null,
			categoryName: current?.category || '',
			showLeaders,
			// the boards for the audience have no line that pushes the leaders to the bottom
			leaderLines: (leaders.length > 0 ? leaders.length + 2 : 1) - (forAudience ? 1 : 0),
			leaderFillerHeight: leaders.length > 0 && showLeaders
				? '--leaderFillerHeight: var(--defaultLeaderFillerHeight)' : '--leaderFillerHeight: 0px',

			records: fopUpdate.records?.recordTable ? fopUpdate.records : null,
			showRecords,
			recordKind,
			recordMessage: recordKind === 'new' ? competitionHub.translate('Scoreboard.NewRecord', lang)
				: recordKind === 'attempt' ? competitionHub.translate('Scoreboard.RecordAttempt', lang) : '',

			showDecisionSection: isOn(options.showDecisionSection, forAudience || isTrue(fopUpdate.decisionSectionOnWarmupScoreboard))
		},
		columnRules: columnRules(options),
		// what the clock of the break shows when its countdown is not running
		waitingBreak: { indefinite: isTrue(fopUpdate.indefiniteBreak), millis: Number(fopUpdate.breakMillisRemaining) || 0 },
		logos: competitionLogos()
	};
}

/** the decision section also has the name of the athlete */
function withShortNames(data, type, fopName, options) {
	const lang = options.lang || options.language || 'en';
	const translate = (key, ...values) => formatText(competitionHub.translate(key, lang), ...values);
	const entries = getAthleteEntries(BOARDS[type].source, fopName, competitionHub.getFopUpdate({ fopName }) || {});
	const short = (athlete) => {
		const entry = athlete?.fullName && entries.find((candidate) => candidate?.fullName === athlete.fullName);
		return entry ? { ...athlete, fullName: displayName(entry, true, translate) } : athlete;
	};
	return {
		...data,
		...(data.currentAttempt ? { currentAttempt: short(data.currentAttempt) } : {}),
		...(data.decisionBlock?.athlete ? { decisionBlock: { ...data.decisionBlock, athlete: short(data.decisionBlock.athlete) } } : {})
	};
}

/** The data of a standard scoreboard, for its style: with the styles of OWLCMS, the board has its own rows. */
export function withOwlcmsBoard(type, fopName, options, data, instance = null) {
	if (!isOwlcmsStyle(options?.style) || data.status === 'waiting') return data;
	const { sortedAthletes, liftingOrderAthletes, startOrderAthletes, leaders, records, ageGroups, ...others } = data;
	const shown = isTrue(options.abbreviatedName) ? withShortNames(others, type, fopName, options) : others;
	return { ...shown, board: owlcmsBoard(type, fopName, options, instance) };
}

/** The files of a copy of an instance of a standard scoreboard, for the `copiedFiles` of its helpers.data.js */
export const copiedBoardFiles = (type) => (copied) => withStyleSheets(BOARDS[type].element || RESULTS_ELEMENT, copied);
