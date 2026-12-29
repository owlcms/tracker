import { competitionHub } from '$lib/server/competition-hub.js';
import { waitingMessage } from '$lib/server/home-page-texts.js';
import { messageText } from '$lib/message-texts.js';
import { excelFile, sheetName, writeAthleteSheet, writeGroupedSheet, writeTeamTables } from '$lib/server/excel-export.js';
import { registerCache } from '$lib/server/cache-utils.js';
import { getFlagUrl } from '$lib/server/flag-resolver.js';
import { activeChampionshipNames } from '$lib/server/championships.js';
import {
	calculateTeamPoints,
	normalizeMastersAgeFactorYear,
	normalizeSinclairYear
} from '@owlcms/tracker-core/scoring';
import { getDefaultMedalChampionship, parseIsoDate, teamPointLiftsForChampionship } from '@owlcms/tracker-core/utils';
import { championshipScore } from '$lib/server/championship-scores.js';
import { imwaPoints } from '$lib/server/imwa-points.js';
import { pageTexts } from '$lib/server/plugin-texts.js';
import { TEXTS } from './texts.js';
import { buildHeaders as buildAthleteHeaders, teamAthleteFromDatabase } from '../team-scoreboard/helpers.data.js';
import { TEXTS as EXPORT_TEXTS } from '../team-scoreboard/texts.js';

const rankingsCache = new Map();
registerCache(rankingsCache);

const SECTION_CONFIG = {
	M: { type: 'M', variant: 'men', label: 'Men', labelKey: 'Gender.Men' },
	F: { type: 'F', variant: 'women', label: 'Women', labelKey: 'Gender.Women' },
	MF: { type: 'MF', variant: 'mixed', label: 'Mixed', labelKey: 'Gender.Mixed' }
};

const DEFAULT_PAGE_SIZE = 10;
const TEMPORARY_MIN_TEAMS_PER_SECTION = 0;
const DEFAULT_SINCLAIR_YEAR = 2024;
const DEFAULT_SMHF_SINCLAIR_YEAR = 2020;
const DEFAULT_SMHF_AGE_FACTOR_YEAR = 2020;

function positiveCap(value) {
	return Number.isFinite(value) && value > 0 ? value : null;
}

function parseNumber(value) {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? value : 0;
	}
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : 0;
	}
	return 0;
}

function normalizeGender(gender) {
	const normalized = String(gender || '').trim().toUpperCase();
	return normalized === 'W' ? 'F' : normalized;
}

function normalizeScoreSystem(scoreSystem) {
	return String(scoreSystem || '')
		.trim()
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, '_');
}

function parseChampionshipFilter(value) {
	if (!value) {
		return null;
	}

	if (Array.isArray(value)) {
		const normalized = value.map((item) => String(item || '').trim()).filter(Boolean);
		return normalized.length > 0 ? new Set(normalized) : null;
	}

	const normalized = String(value)
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean);

	return normalized.length > 0 ? new Set(normalized) : null;
}

function getCompetitionSinclairYear(databaseState) {
	return normalizeSinclairYear(databaseState?.competition?.sinclairYear, DEFAULT_SINCLAIR_YEAR);
}

function resolveSinclairYearOption(optionValue, competitionYear) {
	const normalizedOption = String(optionValue ?? '').trim();
	if (!normalizedOption || normalizedOption.toLowerCase() === 'competition') {
		return competitionYear;
	}

	const parsedYear = Number.parseInt(normalizedOption, 10);
	return normalizeSinclairYear(parsedYear, competitionYear);
}

/** As in OWLCMS, the age that the athlete reaches in the year of the competition */
function calculateAge(athlete, databaseState) {
	const birthYear = parseIsoDate(athlete?.fullBirthDate)?.getUTCFullYear() ?? Number(athlete?.yearOfBirth);
	if (!(birthYear > 0)) {
		return 0;
	}
	const competitionYear = parseIsoDate(databaseState?.competition?.competitionDate)?.getUTCFullYear() ?? new Date().getFullYear();
	return Math.max(competitionYear - birthYear, 0);
}

function buildCategoryCodeMap(databaseState) {
	const categoryCodeToChampionshipName = new Map();

	for (const ageGroup of databaseState?.ageGroups || []) {
		if (!ageGroup?.active || !ageGroup?.championshipName) {
			continue;
		}

		for (const category of ageGroup.categories || []) {
			if (category?.code) {
				categoryCodeToChampionshipName.set(category.code, ageGroup.championshipName);
			}
		}
	}

	return categoryCodeToChampionshipName;
}

function buildDoneSessionSet(databaseState) {
	const doneSessions = new Set();

	for (const session of databaseState?.sessions || []) {
		if (session?.name && session?.done) {
			doneSessions.add(String(session.name));
		}
	}

	return doneSessions;
}

function getParticipationForChampionship(athlete, championshipName, categoryCodeToChampionshipName) {
	for (const participation of athlete?.participations || []) {
		if (categoryCodeToChampionshipName.get(participation?.categoryCode) === championshipName) {
			return participation;
		}
	}

	return null;
}

function resolveTeamName(athlete) {
	const explicitTeamName = String(athlete?.teamName || '').trim();
	if (explicitTeamName) {
		return explicitTeamName;
	}

	const teamId = athlete?.team;
	if (teamId != null && typeof competitionHub.getTeamNameById === 'function') {
		const resolved = String(competitionHub.getTeamNameById({ teamId }) || '').trim();
		if (resolved) {
			return resolved;
		}
	}

	return '';
}

function getScoreMode(sectionType, championship) {
	const scoreSystem = sectionType === 'MF'
		? championship?.mixedTeamScoringSystem
		: championship?.teamScoringSystem;

	return scoreSystem ? 'score' : 'points';
}

function getSectionDenominator(sectionType, championship, rosterSize) {
	if (sectionType === 'M') {
		return Math.min(positiveCap(championship?.mensBestN) ?? rosterSize, rosterSize);
	}

	if (sectionType === 'F') {
		return Math.min(positiveCap(championship?.womensBestN) ?? rosterSize, rosterSize);
	}

	const mixedBestN = positiveCap(championship?.mixedBestN);
	if (mixedBestN != null) {
		return Math.min(mixedBestN, rosterSize);
	}

	const menCap = positiveCap(championship?.mixedMensBestN);
	const womenCap = positiveCap(championship?.mixedWomensBestN);
	if (menCap != null || womenCap != null) {
		return Math.min((menCap ?? 0) + (womenCap ?? 0), rosterSize);
	}

	return rosterSize;
}

function getPrimaryRank(participation, rankKey) {
	if (!participation) {
		return Number.POSITIVE_INFINITY;
	}

	switch (rankKey) {
		case 'SNATCH':
			return participation.snatchRank > 0 ? participation.snatchRank : Number.POSITIVE_INFINITY;
		case 'CJ':
		case 'CLEAN_JERK':
			return participation.cleanJerkRank > 0 ? participation.cleanJerkRank : Number.POSITIVE_INFINITY;
		case 'COMBINED':
			return participation.combinedRank > 0 ? participation.combinedRank : Number.POSITIVE_INFINITY;
		case 'TOTAL':
		default:
			return participation.totalRank > 0 ? participation.totalRank : Number.POSITIVE_INFINITY;
	}
}

/** The order in which the athletes of a team count: the finished sessions first, then the most points */
function comparePointCandidates(left, right) {
	if (left.groupDone !== right.groupDone) {
		return left.groupDone ? -1 : 1;
	}

	if (right.points.score !== left.points.score) {
		return right.points.score - left.points.score;
	}

	if (left.primaryRank !== right.primaryRank) {
		return left.primaryRank - right.primaryRank;
	}

	if (right.total !== left.total) {
		return right.total - left.total;
	}

	if (right.bestSnatch !== left.bestSnatch) {
		return right.bestSnatch - left.bestSnatch;
	}

	if (right.bestCleanJerk !== left.bestCleanJerk) {
		return right.bestCleanJerk - left.bestCleanJerk;
	}

	if (left.bodyWeight !== right.bodyWeight) {
		return left.bodyWeight - right.bodyWeight;
	}

	return left.sortName.localeCompare(right.sortName, undefined, { sensitivity: 'base' });
}

function compareScoreCandidates(left, right) {
	if (right.scoreMetric !== left.scoreMetric) {
		return right.scoreMetric - left.scoreMetric;
	}

	if (right.total !== left.total) {
		return right.total - left.total;
	}

	if (right.bestSnatch !== left.bestSnatch) {
		return right.bestSnatch - left.bestSnatch;
	}

	if (right.bestCleanJerk !== left.bestCleanJerk) {
		return right.bestCleanJerk - left.bestCleanJerk;
	}

	if (left.bodyWeight !== right.bodyWeight) {
		return left.bodyWeight - right.bodyWeight;
	}

	return left.sortName.localeCompare(right.sortName, undefined, { sensitivity: 'base' });
}

function selectCandidates(candidates, sectionType, championship) {
	if (sectionType !== 'MF') {
		const cap = sectionType === 'M'
			? positiveCap(championship?.mensBestN)
			: positiveCap(championship?.womensBestN);
		return cap == null ? [...candidates] : candidates.slice(0, cap);
	}

	const mixedBestN = positiveCap(championship?.mixedBestN);
	if (mixedBestN != null) {
		return candidates.slice(0, mixedBestN);
	}

	const menCap = positiveCap(championship?.mixedMensBestN);
	const womenCap = positiveCap(championship?.mixedWomensBestN);
	const selected = [];
	let menCount = 0;
	let womenCount = 0;

	for (const candidate of candidates) {
		if (candidate.gender === 'M') {
			if (menCap != null && menCount >= menCap) {
				continue;
			}
			menCount += 1;
			selected.push(candidate);
			continue;
		}

		if (candidate.gender === 'F') {
			if (womenCap != null && womenCount >= womenCap) {
				continue;
			}
			womenCount += 1;
			selected.push(candidate);
		}
	}

	return selected;
}

/** Whether the snatch, the clean & jerk and the total give points: the placings counted in the championship, or only the total */
function getPointLifts(championship, databaseState, onlyTotalPoints) {
	return onlyTotalPoints
		? { snatch: false, cleanJerk: false, total: true }
		: teamPointLiftsForChampionship(championship, getDefaultMedalChampionship(databaseState));
}

/** The columns with the points of each lift; none if a single one gives points */
function getPointColumns(candidates) {
	const counts = (lift) => candidates.some(({ lifts }) => lifts[lift]);
	const columns = [...(counts('snatch') ? ['snatchPoints'] : []), ...(counts('cleanJerk') ? ['cjPoints'] : []), ...(counts('total') ? ['totalPoints'] : [])];
	return columns.length > 1 ? columns : [];
}

/** The points that an athlete gives; `score` is their sum */
function buildPointValues({ participation, bestSnatch, bestCleanJerk, total, lifts, isImwa }, championship, sectionType, imwa) {
	const places = [parseNumber(championship?.teamPoints1st) || 28, parseNumber(championship?.teamPoints2nd) || 25, parseNumber(championship?.teamPoints3rd) || 23];
	const placePoints = isImwa ? imwa.places(participation?.categoryCode, places) : places;
	const pointsFor = (counts, rank, lift) => (counts ? calculateTeamPoints(rank, lift, true, ...placePoints) : 0);

	// The medals of the total can be for a score. As in OWLCMS, the mixed teams with members of their own always use the total.
	const isExplicitMixed = sectionType === 'MF' && championship?.explicitMixedTeamMembers;
	const totalRank = isExplicitMixed ? participation?.totalRank : participation?.categoryScoreRank ?? participation?.totalRank;

	const snatchPoints = pointsFor(lifts.snatch, participation?.snatchRank, bestSnatch);
	const cjPoints = pointsFor(lifts.cleanJerk, participation?.cleanJerkRank, bestCleanJerk);
	const totalPoints = pointsFor(lifts.total, totalRank, total);
	return { snatchPoints, cjPoints, totalPoints, score: snatchPoints + cjPoints + totalPoints };
}

function buildHeaders(locale) {
	const texts = pageTexts(TEXTS, locale);
	return {
		rank: competitionHub.translate('Rank', locale),
		team: competitionHub.translate('Team', locale),
		count: competitionHub.getTranslations({ locale })?.Athletes || 'Athletes',
		liveScore: texts['Tracker.TeamRankings.LiveScore'],
		confirmedScore: texts['Tracker.TeamRankings.ConfirmedScore'],
		confirmedPoints: texts['Tracker.TeamRankings.Points'],
		snatchPoints: texts['Tracker.TeamRankings.SnatchPoints'],
		cjPoints: texts['Tracker.TeamRankings.CleanJerkPoints'],
		totalPoints: texts['Tracker.TeamRankings.TotalPoints'],
		page: texts['Tracker.TeamRankings.Page'],
		waitingForData: waitingMessage(locale)
	};
}

function createCandidate(athlete, participation, championship, sectionType, databaseState, doneSessions, scoringConfig, championshipLifts, imwa) {
	const teamName = resolveTeamName(athlete);
	if (!teamName || teamName.trim().toLowerCase() === 'unaffiliated') {
		return null;
	}

	const isImwa = imwa.applies(championship, athlete);
	const candidate = {
		athlete,
		participation,
		isImwa,
		lifts: isImwa ? { snatch: false, cleanJerk: false, total: true } : championshipLifts,
		teamName,
		gender: normalizeGender(athlete?.gender),
		bodyWeight: parseNumber(athlete?.bodyWeight || athlete?.presumedBodyWeight),
		total: parseNumber(athlete?.total),
		bestSnatch: parseNumber(athlete?.bestSnatch),
		bestCleanJerk: parseNumber(athlete?.bestCleanJerk),
		groupDone: athlete?.sessionName ? doneSessions.has(String(athlete.sessionName)) : false,
		sortName: `${athlete?.lastName || ''} ${athlete?.firstName || ''}`.trim(),
		flagUrl: athlete?.flagUrl || athlete?.flagURL || getFlagUrl(teamName, true),
		primaryRank: getPrimaryRank(participation, 'TOTAL')
	};
	candidate.points = buildPointValues(candidate, championship, sectionType, imwa);

	const isMixed = sectionType === 'MF';
	const scoringSystem = isMixed ? championship?.mixedTeamScoringSystem : championship?.teamScoringSystem;
	candidate.scoreMetric = scoringSystem
		? championshipScore(normalizeScoreSystem(scoringSystem), { ...candidate, age: calculateAge(athlete, databaseState) }, {
			...scoringConfig,
			databaseState,
			withoutTotal: (isMixed ? championship.mixedTeamScoresWithoutTotal : championship.teamScoresWithoutTotal) === true
		})
		: 0;
	return candidate;
}

function buildSectionCandidates(databaseState, championshipName, championship, sectionType, categoryCodeToChampionshipName, doneSessions, scoringConfig, championshipLifts, imwa) {
	const candidates = [];

	for (const athlete of databaseState?.athletes || []) {
		const athleteGender = normalizeGender(athlete?.gender);
		if ((sectionType === 'M' || sectionType === 'F') && athleteGender !== sectionType) {
			continue;
		}

		const participation = getParticipationForChampionship(athlete, championshipName, categoryCodeToChampionshipName);
		if (!participation) {
			continue;
		}

		const eligible = sectionType === 'MF' && championship?.explicitMixedTeamMembers
			? participation.mixedTeamMember === true
			: participation.teamMember === true;
		if (!eligible) {
			continue;
		}

		const candidate = createCandidate(athlete, participation, championship, sectionType, databaseState, doneSessions, scoringConfig, championshipLifts, imwa);
		if (candidate) {
			candidates.push(candidate);
		}
	}

	return candidates;
}

/** The teams in winning order. `counted` has the athletes who make up the points or the confirmed score. */
function buildTeamRows(sectionCandidates, sectionType, championship, mode) {
	const teamMap = new Map();

	for (const candidate of sectionCandidates) {
		if (!teamMap.has(candidate.teamName)) {
			teamMap.set(candidate.teamName, []);
		}
		teamMap.get(candidate.teamName).push(candidate);
	}

	const rows = [];

	for (const [teamName, candidates] of teamMap.entries()) {
		const rosterSize = candidates.length;
		const countDenominator = getSectionDenominator(sectionType, championship, rosterSize);
		const pointOrder = [...candidates].sort(comparePointCandidates);
		const scoreOrder = [...candidates].sort(compareScoreCandidates);

		if (mode === 'points') {
			const counted = selectCandidates(pointOrder, sectionType, championship).filter((candidate) => candidate.groupDone);
			const sum = (field) => counted.reduce((total, candidate) => total + candidate.points[field], 0);
			const confirmedPoints = sum('score');

			rows.push({
				teamName,
				flagUrl: candidates[0]?.flagUrl || null,
				countNumerator: counted.length,
				countDenominator,
				confirmedPoints,
				snatchPoints: sum('snatchPoints'),
				cjPoints: sum('cjPoints'),
				totalPoints: sum('totalPoints'),
				sortValue: confirmedPoints,
				counted,
				stableName: teamName
			});
			continue;
		}

		const liveSelected = selectCandidates(scoreOrder, sectionType, championship);
		const confirmedSelected = selectCandidates(scoreOrder.filter((candidate) => candidate.groupDone), sectionType, championship);

		const liveScore = liveSelected.reduce((sum, candidate) => sum + candidate.scoreMetric, 0);
		const confirmedScore = confirmedSelected.reduce((sum, candidate) => sum + candidate.scoreMetric, 0);
		const countNumerator = liveSelected.filter((candidate) => candidate.scoreMetric > 0).length;

		rows.push({
			teamName,
			flagUrl: candidates[0]?.flagUrl || null,
			countNumerator,
			countDenominator,
			liveScore,
			confirmedScore,
			sortValue: confirmedScore,
			counted: confirmedSelected,
			stableName: teamName
		});
	}

	rows.sort((left, right) => {
		if (right.sortValue !== left.sortValue) {
			return right.sortValue - left.sortValue;
		}
		return left.stableName.localeCompare(right.stableName, undefined, { sensitivity: 'base' });
	});

	while (rows.length < TEMPORARY_MIN_TEAMS_PER_SECTION) {
		const index = rows.length + 1;
		rows.push({
			teamName: `Demo Team ${String(index).padStart(2, '0')}`,
			flagUrl: null,
			countNumerator: 0,
			countDenominator: 0,
			confirmedPoints: 0,
			snatchPoints: 0,
			cjPoints: 0,
			totalPoints: 0,
			liveScore: 0,
			confirmedScore: 0,
			sortValue: Number.NEGATIVE_INFINITY,
			stableName: `zz-demo-team-${String(index).padStart(2, '0')}`,
			isDummy: true
		});
	}

	return rows.map((row, index) => ({
		...row,
		rank: index + 1
	}));
}

function buildPagesForSection({ rows: sectionRows, championshipName, sectionType, sectionLabel, mode, pointColumns }, headers, options) {
	if (sectionRows.length === 0) {
		return [];
	}

	const sectionInfo = SECTION_CONFIG[sectionType];
	const pageSize = Math.max(1, parseNumber(options?.pageSize) || DEFAULT_PAGE_SIZE);
	const teamLimit = Math.max(0, parseNumber(options?.teamLimit) || 0);
	const limitedRows = teamLimit > 0 ? sectionRows.slice(0, teamLimit) : sectionRows;
	const pageCount = Math.ceil(limitedRows.length / pageSize);

	return Array.from({ length: pageCount }, (_, pageIndex) => ({
		pageKey: `${championshipName}-${sectionType}-${pageIndex + 1}`,
		championshipName,
		sectionType,
		sectionLabel,
		sectionColorVariant: sectionInfo.variant,
		pageNumber: pageIndex + 1,
		pageCount,
		headers,
		mode,
		pointColumns,
		rows: limitedRows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map(({ counted, ...row }) => row)
	}));
}

/** The rankings that a championship has: its men's and women's teams, its mixed teams, or both */
function getSectionTypes(championship) {
	return [
		...(championship?.genderedTeamsEnabled !== false ? ['M', 'F'] : []),
		...(championship?.mixedTeamEnabled === true ? ['MF'] : [])
	];
}

function readScoringConfig(options, databaseState) {
	const competitionSinclairYear = getCompetitionSinclairYear(databaseState);
	return {
		sinclairYear: competitionSinclairYear,
		smhfOverrideSinclairYear: resolveSinclairYearOption(options?.smhfOverrideSinclairYear, competitionSinclairYear, DEFAULT_SMHF_SINCLAIR_YEAR),
		smhfAgeFactorYear: normalizeMastersAgeFactorYear(options?.smhfAgeFactorYear, DEFAULT_SMHF_AGE_FACTOR_YEAR)
	};
}

const readOnlyTotalPoints = (options) => options?.onlyTotalPoints === true || String(options?.onlyTotalPoints).toLowerCase() === 'true';

/**
 * The active championships that are selected, or all of them when none is. A selection that was saved for another competition,
 * and has none of the championships of this one, shows no checked box in the settings: it is the same as no selection.
 */
function selectChampionships(options, databaseState) {
	const active = activeChampionshipNames(databaseState);
	const filter = parseChampionshipFilter(options?.championships);
	const selected = filter ? active.filter((name) => filter.has(name)) : [];
	return selected.length > 0 ? selected : active;
}

/** The rankings of the men's, women's and mixed teams of each championship, with all the teams */
function buildSections(databaseState, options, scoringConfig, locale) {
	const categoryCodeToChampionshipName = buildCategoryCodeMap(databaseState);
	const doneSessions = buildDoneSessionSet(databaseState);
	const translations = competitionHub.getTranslations({ locale });
	const imwa = imwaPoints(databaseState);
	const sections = [];

	for (const championshipName of selectChampionships(options, databaseState)) {
		const championship = databaseState.championshipMap[championshipName];
		if (!championship) {
			continue;
		}

		const lifts = getPointLifts(championship, databaseState, readOnlyTotalPoints(options));
		for (const sectionType of getSectionTypes(championship)) {
			const candidates = buildSectionCandidates(databaseState, championshipName, championship, sectionType, categoryCodeToChampionshipName, doneSessions, scoringConfig, lifts, imwa);
			if (candidates.length === 0) {
				continue;
			}

			const mode = getScoreMode(sectionType, championship);
			const { label, labelKey } = SECTION_CONFIG[sectionType];
			sections.push({
				championshipName,
				sectionType,
				sectionLabel: `${championshipName} ${translations?.[labelKey] || label}`,
				mode,
				pointColumns: mode === 'points' ? getPointColumns(candidates) : [],
				rows: buildTeamRows(candidates, sectionType, championship, mode)
			});
		}
	}

	return sections;
}

export function getScoreboardData(_fopName = '*', options = {}) {
	const databaseState = competitionHub.getDatabaseState();
	const locale = options?.lang || options?.language || 'en';
	const headers = buildHeaders(locale);
	const scoringConfig = readScoringConfig(options, databaseState);

	if (!databaseState?.athletes || !databaseState?.championshipMap) {
		return {
			scoreboardName: 'Team Rankings',
			competition: { name: databaseState?.competition?.competitionName || 'Competition' },
			status: 'waiting',
			message: headers.waitingForData,
			headers,
			options: {
				smhfOverrideSinclairYear: scoringConfig.smhfOverrideSinclairYear,
				smhfAgeFactorYear: scoringConfig.smhfAgeFactorYear,
				pageSize: Math.max(1, parseNumber(options?.pageSize) || DEFAULT_PAGE_SIZE),
				pagePauseMs: Math.max(500, parseNumber(options?.pagePauseMs) || 5000),
				sweepDurationMs: Math.max(200, parseNumber(options?.sweepDurationMs) || 1200),
				championships: [],
				teamLimit: Math.max(0, parseNumber(options?.teamLimit) || 0),
				onlyTotalPoints: readOnlyTotalPoints(options)
			},
			pages: []
		};
	}

	const normalizedOptions = {
		smhfOverrideSinclairYear: scoringConfig.smhfOverrideSinclairYear,
		smhfAgeFactorYear: scoringConfig.smhfAgeFactorYear,
		pageSize: Math.max(1, parseNumber(options?.pageSize) || DEFAULT_PAGE_SIZE),
		pagePauseMs: Math.max(500, parseNumber(options?.pagePauseMs) || 5000),
		sweepDurationMs: Math.max(200, parseNumber(options?.sweepDurationMs) || 1200),
		championships: parseChampionshipFilter(options?.championships),
		teamLimit: Math.max(0, parseNumber(options?.teamLimit) || 0),
		onlyTotalPoints: readOnlyTotalPoints(options)
	};

	const cacheKey = JSON.stringify({
		lastUpdate: databaseState?.lastUpdate || 0,
		checksum: databaseState?.databaseChecksum || null,
		locale,
		normalizedOptions: {
			sinclairYear: scoringConfig.sinclairYear,
			smhfOverrideSinclairYear: normalizedOptions.smhfOverrideSinclairYear,
			smhfAgeFactorYear: normalizedOptions.smhfAgeFactorYear,
			pageSize: normalizedOptions.pageSize,
			pagePauseMs: normalizedOptions.pagePauseMs,
			sweepDurationMs: normalizedOptions.sweepDurationMs,
			championships: normalizedOptions.championships ? [...normalizedOptions.championships] : null,
			teamLimit: normalizedOptions.teamLimit,
			onlyTotalPoints: normalizedOptions.onlyTotalPoints
		}
	});

	if (rankingsCache.has(cacheKey)) {
		return rankingsCache.get(cacheKey);
	}

	const selectedChampionshipNames = selectChampionships(options, databaseState);
	const pages = buildSections(databaseState, options, scoringConfig, locale)
		.flatMap((section) => buildPagesForSection(section, headers, normalizedOptions));

	const result = {
		scoreboardName: 'Team Rankings',
		competition: {
			name: databaseState?.competition?.competitionName || 'Competition'
		},
		status: pages.length > 0 ? 'ready' : 'waiting',
		message: pages.length > 0 ? null : headers.waitingForData,
		headers,
		options: {
			smhfOverrideSinclairYear: normalizedOptions.smhfOverrideSinclairYear,
			smhfAgeFactorYear: normalizedOptions.smhfAgeFactorYear,
			pageSize: normalizedOptions.pageSize,
			pagePauseMs: normalizedOptions.pagePauseMs,
			sweepDurationMs: normalizedOptions.sweepDurationMs,
			championships: selectedChampionshipNames,
			teamLimit: normalizedOptions.teamLimit,
			onlyTotalPoints: normalizedOptions.onlyTotalPoints
		},
		pages,
		lastUpdate: databaseState?.lastUpdate || Date.now()
	};

	rankingsCache.set(cacheKey, result);
	return result;
}

function usesGamx(championship) {
	return [championship?.teamScoringSystem, championship?.mixedTeamScoringSystem].some((system) => normalizeScoreSystem(system).includes('GAMX'));
}

/** The columns of the page for a section, as a table for Excel */
function buildExcelTable({ sectionLabel, mode, pointColumns, rows }, headers) {
	const columns = [['rank'], ['team', 'teamName'], ['count']];
	if (mode === 'score') {
		columns.push(['liveScore'], ['confirmedScore']);
	} else {
		columns.push(...pointColumns.map((column) => [column]), ['confirmedPoints']);
	}

	return {
		title: sectionLabel,
		headers: columns.map(([header]) => headers[header]),
		formats: columns.map((_, index) => (index < 3 ? null : mode === 'score' ? '0.00' : '0')),
		rows: rows.map((row) => columns.map(([header, field = header]) => (field === 'count' ? `${row.countNumerator} / ${row.countDenominator}` : row[field])))
	};
}

/** The teams in winning order, each with the athletes who make up its points or its confirmed score */
function buildAthleteSection({ sectionLabel, mode, pointColumns, rows }) {
	const scoresOf = (values, score) => ({ ...Object.fromEntries(pointColumns.map((column) => [column, values[column]])), score });

	return {
		title: sectionLabel,
		format: mode === 'score' ? '0.00' : '0',
		teams: rows.map((row) => ({
			teamName: row.teamName,
			scores: scoresOf(row, mode === 'score' ? row.confirmedScore : row.confirmedPoints),
			athletes: row.counted.map((candidate) => ({
				...teamAthleteFromDatabase(candidate.athlete),
				teamName: candidate.teamName,
				gender: candidate.gender,
				// an athlete can have another category in another championship
				category: String(candidate.participation.categoryCode || '').replace(/_/g, ' '),
				bestSnatch: candidate.bestSnatch,
				bestCleanJerk: candidate.bestCleanJerk,
				displayTotal: candidate.total,
				includedInTeamScore: true,
				scores: scoresOf(candidate.points, mode === 'score' ? candidate.scoreMetric : candidate.points.score)
			}))
		}))
	};
}

/** One Excel file with the rankings of all the teams, the athletes who count grouped by team, and one row for each of them */
async function exportResults(options) {
	const databaseState = competitionHub.getDatabaseState();
	const locale = options.lang || options.language || 'en';

	// OWLCMS only sends the GAMX tables when they are asked for. The page asks for them, but it may never have been opened.
	if (Object.values(databaseState?.championshipMap || {}).some(usesGamx) && !(await competitionHub.ensurePluginPreconditions(['gamx_zip']))) {
		return { success: false, error: 'no_gamx', message: waitingMessage(locale) };
	}

	const sections = databaseState?.athletes && databaseState.championshipMap
		? buildSections(databaseState, options, readScoringConfig(options, databaseState), locale)
		: [];
	if (sections.length === 0) {
		return { success: false, error: 'no_data', message: messageText('NoTeamResults') };
	}

	const translations = competitionHub.getTranslations({ locale }) || {};
	const headers = buildHeaders(locale);
	const athleteHeaders = buildAthleteHeaders(translations, locale);
	const athleteSections = sections.map(buildAthleteSection);
	const scoreColumns = [
		...['snatchPoints', 'cjPoints', 'totalPoints'].filter((key) => sections.some(({ pointColumns }) => pointColumns.includes(key))).map((key) => ({ key, header: headers[key] })),
		{ key: 'score', header: sections.every(({ mode }) => mode === 'points') ? headers.confirmedPoints : athleteHeaders.score }
	];
	const athleteRows = athleteSections.flatMap(({ title, format, teams }) => teams.flatMap(({ athletes }) => athletes.map((athlete) => ({ title, format, athlete }))));

	return excelFile('Team_Rankings', (workbook) => {
		const addSheet = (key, english = EXPORT_TEXTS[key]) => workbook.addWorksheet(sheetName(translations[key] || english));
		writeTeamTables(addSheet('Tracker.Card.team-rankings.name', 'Team Rankings'), sections.map((section) => buildExcelTable(section, headers)));
		writeGroupedSheet(addSheet('Tracker.TeamExport.ScoreboardFormat'), athleteSections, athleteHeaders, scoreColumns);
		writeAthleteSheet(addSheet('Tracker.TeamExport.FlatFormat'), athleteRows, athleteHeaders, scoreColumns, {
			sectionHeader: translations.Championship || 'Championship',
			genderHeader: translations.Gender || 'Gender'
		});
	});
}

/** The actions of the settings dialog */
export async function handleAction({ action, options = {} }) {
	if (action === 'exportResults') return exportResults(options);
	return { success: false, error: 'unknown_action', message: `Unknown action: ${action}` };
}

export default getScoreboardData;