/**
 * The data of the medals board of OWLCMS (ResultsMedals.js), with the rules of ResultsMedals.java: which categories to show,
 * in which order, and who has a medal.
 *
 * The ranks, the totals and the scores are those of the database of OWLCMS. None is computed here. A medalist can come from
 * another session, and the lifts of this one change the ranks there: OWLCMS is then asked for its database again.
 */

import {
	buildMedalLiftsResolver, formatRankDisplay, getUnfinishedCategories, isCategoryFinished, isMedalist
} from '@owlcms/tracker-core/utils';
import { competitionHub } from './competition-hub.js';
import { boardRow, boardTexts, className, competitionLogos, formatText, isOn, isTrue, STYLES } from './owlcms-board.js';
import { columnProperties, columnRules, sizes } from './owlcms-display-options.js';
import { ownStyleSheets, withStyleSheets } from './instance-style-sheets.js';
import { buildRankContext, hasFeatureSwitch } from './standard-scoreboard-helpers.js';
import { isOwlcmsStyle } from '../scoreboard-styles.js';

const ELEMENT = 'resultsmedals-template';

/** the medal ceremony in progress: FieldOfPlay.getActiveCeremony */
function medalCeremony(fopUpdate) {
	if (fopUpdate.ceremonyType !== 'MEDALS' || fopUpdate.ceremonyEventType === 'ceremonyDone') return null;
	const { ceremonySession: session, ceremonyCategory: category, ceremonyAgeGroup: ageGroup, ceremonyChampionship: championship } = fopUpdate;
	return { session, category, ageGroup, championship };
}

/** the name of an age group as OWLCMS shows it, which starts the names of its categories: "U15 F" for "U15 F 45" */
const ageGroupName = (category) => String(category.categoryName || '').replace(/\s*\S+$/, '');

const GENDERS = ['F', 'M', 'I'];

/** MedalCategoryComparator: women first, then the championships in their order, then the age groups and the body weights */
function compareCategories(mastersOrder) {
	return (a, b) => GENDERS.indexOf(a.category.gender) - GENDERS.indexOf(b.category.gender)
		|| a.championshipOrder - b.championshipOrder
		// the oldest masters lift first
		|| (mastersOrder ? b.ageGroup.maxAge - a.ageGroup.maxAge || b.ageGroup.minAge - a.ageGroup.minAge : 0)
		|| ageGroupName(a.category).localeCompare(ageGroupName(b.category))
		|| a.ageGroup.maxAge - b.ageGroup.maxAge || a.ageGroup.minAge - b.ageGroup.minAge
		|| a.category.maximumWeight - b.category.maximumWeight;
}

/** The categories whose medals are shown: those that are finished, for the ceremony, the session, or all the sessions done */
function medalCategories(databaseState, sessionName, scope) {
	const { athletes = [], ageGroups = [], championships = [], sessions = [] } = databaseState;
	const done = new Set(sessions.filter((session) => session.done && (session.lastCJDecisionTime || session.lastSnatchDecisionTime)).map(({ name }) => name));
	const codes = new Set(athletes.filter((athlete) => athlete.sessionName && (sessionName ? athlete.sessionName === sessionName : done.has(athlete.sessionName)))
		.flatMap((athlete) => (athlete.participations || []).map(({ categoryCode }) => categoryCode)));
	const unfinished = getUnfinishedCategories(databaseState);
	const orders = new Map(championships.map(({ name, order }) => [name, order ?? Number.MAX_SAFE_INTEGER]));
	const masters = isTrue(databaseState.competition?.masters) || isTrue(sessions.find(({ name }) => name === sessionName)?.masters);
	return ageGroups.filter((ageGroup) => ageGroup.medals === true && (!scope?.championship || ageGroup.championshipName === scope.championship))
		.flatMap((ageGroup) => (ageGroup.categories || []).map((category) => ({
			category, ageGroup, championship: championships.find(({ name }) => name === ageGroup.championshipName) || null,
			championshipOrder: orders.get(ageGroup.championshipName) ?? Number.MAX_SAFE_INTEGER
		})))
		.filter(({ category }) => codes.has(category.code) && isCategoryFinished(category, unfinished)
			&& (!scope?.category || category.categoryName === scope.category)
			&& (!scope?.ageGroup || ageGroupName(category) === scope.ageGroup))
		.sort(compareCategories(masters));
}

/** a lift that was done, from the database */
function attempt(value) {
	const text = String(value ?? '').trim();
	if (!text) return null;
	return { liftStatus: Number(text) > 0 ? 'good' : 'bad', stringValue: text };
}
const attempts = (athlete, lift) => [1, 2, 3].map((number) => attempt(athlete[`${lift}${number}ActualLift`]));

const weight = (value) => (Number(value) > 0 ? String(value) : '-');
const kilograms = (value) => (value > 0 ? `+${value}` : '');

/** the title of a scoring system: Ranking.getScoringTitle */
const scoringTitle = (systems, lang) => {
	const [system] = systems;
	return competitionHub.translate(systems.size === 1 && system ? `Ranking.${system}` : 'Score', lang);
};

/** the last ranks for which the database was asked, for each platform */
const databaseAsked = new Map();

/** Ask OWLCMS for its database when the ranks of the athletes of the session change, once the medals can be given */
function askForRanks(fopName, { sessionName, ready, databaseState }) {
	const ranks = (databaseState.athletes || []).filter((athlete) => athlete.sessionName === sessionName).map((athlete) => `${athlete.key}:${(athlete.participations || [])
		.map(({ categoryCode, snatchRank, cleanJerkRank, totalRank, categoryScoreRank }) => [categoryCode, snatchRank, cleanJerkRank, totalRank, categoryScoreRank].join()).join(';')}`);
	const key = ready ? [sessionName, ...ranks.sort()].join('|') : '';
	if (databaseAsked.get(fopName) === key) return;
	databaseAsked.set(fopName, key);
	// the pages are updated when it arrives
	if (key) Promise.resolve(competitionHub.refreshResources?.(['database'])).catch(() => {});
}

/**
 * What the page needs for the medals.
 * @param {string} fopName
 * @param {object} options those of the scoreboard; `style` is one of those of OWLCMS
 * @param {object} [instance]
 */
export function medalsBoard(fopName, options = {}, instance = null) {
	const style = isOwlcmsStyle(options.style) ? options.style : 'nogrid';
	const { video } = STYLES[style];
	const abbreviated = isTrue(options.abbreviatedName);
	const lang = options.lang || options.language || 'en';
	const translate = (key, ...values) => formatText(competitionHub.translate(key, lang), ...values);
	const fopUpdate = competitionHub.getFopUpdate({ fopName }) || {};
	const databaseState = competitionHub.getDatabaseState() || {};
	const rankContext = buildRankContext(databaseState, lang);

	const ceremony = medalCeremony(fopUpdate);
	const sessionName = (ceremony ? ceremony.session : fopUpdate.sessionName) || '';
	askForRanks(fopName, { sessionName, databaseState, ready: Boolean(ceremony) || !sessionName || fopUpdate.mode === 'SESSION_DONE' || fopUpdate.breakType === 'GROUP_DONE' });

	const liftsOf = buildMedalLiftsResolver(databaseState);
	const withFlags = !hasFeatureSwitch(databaseState, 'medalFlagsForCategoryOnly');
	const score = new Intl.NumberFormat(lang, { minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false });
	const bodyWeight = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	const byCategory = new Map();
	for (const athlete of databaseState.athletes || []) {
		if (!athlete.sessionName) continue;
		for (const participation of athlete.participations || []) {
			byCategory.set(participation.categoryCode, [...(byCategory.get(participation.categoryCode) || []), { athlete, participation }]);
		}
	}

	const row = ({ athlete, participation, medals }, { category, championship }) => {
		const rank = (rankingType, value) => String(formatRankDisplay({
			rank: value, rankingType, athlete, category, database: databaseState, labels: rankContext.rankLabels
		}));
		const lastName = String(athlete.preferredLastName || athlete.lastName || '').toUpperCase();
		const firstName = athlete.preferredFirstName || athlete.firstName || '';
		const byScore = (championship?.scoringSystem || 'TOTAL') !== 'TOTAL';
		const medalRank = participation.categoryScoreRank;
		const scored = byScore && participation.categoryScore > 0.001;
		const entry = {
			...athlete,
			fullName: lastName && firstName ? translate('FullNameFormat', lastName, firstName) : lastName || firstName,
			yearOfBirth: athlete.yearOfBirth ?? String(athlete.isoBirthDate || '').slice(0, 4),
			bodyWeight: athlete.bodyWeight > 0 ? bodyWeight.format(athlete.bodyWeight) : '',
			sattempts: attempts(athlete, 'snatch'),
			cattempts: attempts(athlete, 'cleanJerk'),
			bestSnatch: weight(athlete.bestSnatch),
			bestCleanJerk: weight(athlete.bestCleanJerk),
			total: weight(athlete.total),
			snatchRank: rank('snatch', participation.snatchRank),
			cleanJerkRank: rank('cleanJerk', participation.cleanJerkRank),
			medalRank: rank('medal', medalRank),
			medalScore: byScore ? (scored ? score.format(participation.categoryScore) : '-') : '',
			medalKgTop: scored && medalRank > 1 ? kilograms(participation.categoryScoreKgTop) : '',
			medalKgUp: scored && medalRank > 1 ? kilograms(participation.categoryScoreKgDelta) : '',
			sinclairRank: rank('bestLifter', participation.bestAthleteRank)
		};
		return {
			...boardRow(entry, { category: category.categoryName, highlighted: false, anyFlag: true, medals, abbreviated, translate }),
			classname: '',
			...(withFlags ? {} : { flagURL: '', flagClass: '' })
		};
	};

	const shown = [];
	for (const selected of medalCategories(databaseState, sessionName, ceremony)) {
		const { category, ageGroup, championship } = selected;
		const lifts = liftsOf(ageGroup.championshipName);
		const medal = (athlete, rankingType, rank) => (isMedalist({ rank, rankingType, athlete, category, database: databaseState }) ? `medal${rank}` : '');
		const medalists = (byCategory.get(category.code) || []).map(({ athlete, participation }) => ({
			athlete, participation,
			medals: {
				snatch: lifts.snatch ? medal(athlete, 'snatch', participation.snatchRank) : '',
				cleanJerk: lifts.cleanJerk ? medal(athlete, 'cleanJerk', participation.cleanJerkRank) : '',
				medal: lifts.total ? medal(athlete, 'medal', participation.categoryScoreRank) : ''
			}
		})).filter(({ medals }) => medals.snatch || medals.cleanJerk || medals.medal);
		if (medalists.length === 0) continue;
		// in the order of the ranks; those who have a medal for a lift and no total are last
		const place = ({ participation }) => (participation.categoryScoreRank > 0 ? participation.categoryScoreRank : Number.MAX_SAFE_INTEGER);
		shown.push({ ...selected, rows: medalists.sort((a, b) => place(a) - place(b)).map((medalist) => row(medalist, selected)) });
	}

	const shownChampionships = shown.map(({ championship }) => championship).filter(Boolean);
	const medalSystems = new Set(shownChampionships.map(({ scoringSystem }) => scoringSystem || 'TOTAL').filter((system) => system !== 'TOTAL'));
	const showMedalScore = medalSystems.size > 0;
	const showSinclair = hasFeatureSwitch(databaseState, 'displayBestScore') || isTrue(fopUpdate.showSinclair);
	const rows = shown.flatMap((category) => category.rows);
	const session = (databaseState.sessions || []).find(({ name }) => name === sessionName);

	return {
		element: ELEMENT,
		attributes: {},
		properties: {
			stylesDir: style,
			ownSheets: ownStyleSheets(instance, style),
			platformName: className(fopName),
			darkMode: 'dark',
			teamWidthClass: rows.some(({ teamName }) => teamName.trim().length > 6) ? 'wideTeams' : 'narrowTeams',
			...sizes(STYLES[style], options),
			colorOverride: '',
			video,
			t: boardTexts(databaseState, lang),
			mode: ceremony ? 'CEREMONY' : fopUpdate.mode || 'WAIT',

			competitionName: fopUpdate.competitionName || databaseState.competition?.competitionName || databaseState.competition?.name || '',
			displayTitle: competitionHub.translate('CeremonyType.MEDALS', lang),
			groupDescription: sessionName ? String(session?.description || '').trim() || translate('Group_number', sessionName) : '',

			medalCategories: shown.map(({ category, championship, rows: leaders }, index) => ({
				categoryName: category.categoryName,
				rankingTitle: competitionHub.translate('Scoreboard.Rank', lang),
				scoreScoringTitle: scoringTitle(new Set([championship?.bestAthleteScoringSystem]), lang),
				scoreRankingTitle: competitionHub.translate('Scoreboard.Rank', lang),
				showCatHeader: index === 0 ? '' : 'display:none;',
				categoryDone: true,
				leaders
			})),
			showLiftRanks: true,
			showBodyWeight: hasFeatureSwitch(databaseState, 'displayBodyWeight') || isTrue(fopUpdate.showBodyWeight),
			showMedalScore,
			showMedalKgTop: showMedalScore && isOn(options.showKgLeader, isTrue(fopUpdate.showKgLeader)),
			showMedalKgUp: showMedalScore && isOn(options.showKgDelta, isTrue(fopUpdate.showKgDelta)),
			medalScoringName: scoringTitle(medalSystems, lang),
			showSinclair,
			showSinclairRank: isTrue(fopUpdate.showSinclairRank),
			...columnProperties(options)
		},
		columnRules: columnRules(options),
		waitingBreak: {},
		logos: competitionLogos()
	};
}

/** The data of the page of the medals. The finished categories are also shown when there is no session on the platform. */
export function withMedalsBoard(fopName, options, data, instance = null) {
	if (!competitionHub.getDatabaseState()?.athletes?.length) return data;
	const { sortedAthletes, liftingOrderAthletes, startOrderAthletes, leaders, records, ...others } = data;
	const board = medalsBoard(fopName, options, instance);
	return { ...others, status: 'ready', message: null, mode: board.properties.mode, board };
}

/** The files of a copy of an instance: see copiedFiles in helpers.data.js */
export const copiedMedalsFiles = (copied) => withStyleSheets(ELEMENT, copied);
