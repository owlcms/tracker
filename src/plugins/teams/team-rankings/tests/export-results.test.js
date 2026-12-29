import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import { competitionHub } from '@owlcms/tracker-core';
import { getScoreboardData, handleAction } from '../helpers.data.js';

let nextKey = 1;
/** An athlete of a finished session, with the same rank for the snatch, the clean & jerk and the total */
const athlete = (championship, gender, teamName, rank, total) => ({
	key: nextKey++, teamName, gender, lastName: `Athlete ${nextKey}`, bodyWeight: 70, sessionName: '1',
	bestSnatch: total * 0.45, bestCleanJerk: total * 0.55, total,
	participations: [{ categoryCode: `${championship}_${gender}`, teamMember: true, snatchRank: rank, cleanJerkRank: rank, totalRank: rank }]
});
const ageGroup = (championshipName) => ({ active: true, championshipName, categories: [{ code: `${championshipName}_F` }, { code: `${championshipName}_M` }] });

const database = () => ({
	competition: { competitionName: 'Test' },
	sessions: [{ name: '1', done: true }],
	ageGroups: [ageGroup('U15'), ageGroup('Senior')],
	championshipMap: {
		U15: { snatchCJTotalMedals: true, mixedTeamEnabled: true },
		Senior: { teamScoringSystem: 'TOTAL' }
	},
	athletes: [
		athlete('U15', 'M', 'Alfa', 2, 180), athlete('U15', 'M', 'Beta', 1, 200), athlete('U15', 'F', 'Alfa', 1, 120),
		athlete('Senior', 'M', 'Alfa', 1, 300.5), athlete('Senior', 'M', 'Beta', 2, 290)
	]
});

async function exportSheets(options = {}) {
	const result = await handleAction({ action: 'exportResults', options: { lang: 'en', ...options } });
	expect(result).toMatchObject({ success: true, filename: expect.stringMatching(/^Team_Rankings_[\d-]+\.xlsx$/) });
	const workbook = new ExcelJS.Workbook();
	await workbook.xlsx.load(Buffer.from(result.buffer, 'base64'));
	expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['Team Rankings', 'Scoreboard Format', 'Simple Table']);
	return workbook.worksheets.map((sheet) => {
		const rows = [];
		sheet.eachRow((row) => rows.push(row.values.slice(1)));
		return rows;
	});
}

const exportResults = async (options) => (await exportSheets(options))[0];

const titles = (rows) => rows.filter((row) => row.length === 1).map(([title]) => title);

describe('the exported team rankings', () => {
	let state;
	beforeEach(() => {
		competitionHub.setLocalFilesDir({ localFilesDir: '/nonexistent' });
		state = database();
		vi.spyOn(competitionHub, 'getDatabaseState').mockImplementation(() => state);
		vi.spyOn(competitionHub, 'getTranslations').mockReturnValue({ Rank: 'Rank', Team: 'Team' });
		state.databaseChecksum = `test-${nextKey}`; // the rankings are cached
	});

	afterEach(() => vi.restoreAllMocks());

	it('have the columns of the page for each championship, in winning order', async () => {
		expect(await exportResults()).toEqual([
			['U15 Men'],
			['Rank', 'Team', 'Athletes', 'Snatch Points', 'Clean & Jerk Points', 'Total Points', 'Points'],
			[1, 'Beta', '1 / 1', 28, 28, 28, 84],
			[2, 'Alfa', '1 / 1', 25, 25, 25, 75],
			['U15 Women'],
			['Rank', 'Team', 'Athletes', 'Snatch Points', 'Clean & Jerk Points', 'Total Points', 'Points'],
			[1, 'Alfa', '1 / 1', 28, 28, 28, 84],
			['U15 Mixed'],
			['Rank', 'Team', 'Athletes', 'Snatch Points', 'Clean & Jerk Points', 'Total Points', 'Points'],
			[1, 'Alfa', '2 / 2', 53, 53, 53, 159],
			[2, 'Beta', '1 / 1', 28, 28, 28, 84],
			['Senior Men'],
			['Rank', 'Team', 'Athletes', 'Live Score', 'Confirmed Score'],
			[1, 'Alfa', '1 / 1', 300.5, 300.5],
			[2, 'Beta', '1 / 1', 290, 290]
		]);
	});

	it('have the athletes who count, grouped by team in winning order, with the points of each lift', async () => {
		const [, grouped] = await exportSheets({ championships: 'U15' });
		expect(grouped[0].slice(14)).toEqual(['Total', 'Snatch Points', 'Clean & Jerk Points', 'Total Points', 'Points']);
		// the title of a section, a team with its points, or an athlete with the total and the points
		const summary = grouped.slice(2).map((row) => (row[0] === row[18] ? row[0] : [row[1].startsWith('ATHLETE') ? row[14] : row[0], ...row.slice(15)]));
		expect(summary).toEqual([
			'U15 Men', ['Beta', 28, 28, 28, 84], [200, 28, 28, 28, 84], ['Alfa', 25, 25, 25, 75], [180, 25, 25, 25, 75],
			'U15 Women', ['Alfa', 28, 28, 28, 84], [120, 28, 28, 28, 84],
			'U15 Mixed', ['Alfa', 53, 53, 53, 159], [120, 28, 28, 28, 84], [180, 25, 25, 25, 75], ['Beta', 28, 28, 28, 84], [200, 28, 28, 28, 84]
		]);
	});

	it('have one row for each athlete who counts, with the championship and the category in it', async () => {
		state.championshipMap.Senior.mensBestN = 1;
		state.athletes.push(athlete('Senior', 'M', 'Alfa', 3, 250));
		const [, , table] = await exportSheets({ championships: 'Senior' });
		expect(table[0][0]).toBe('Championship');
		expect(table.slice(1).map((row) => [row[0], row[2], row[4], row[15], row[16], row[17]])).toEqual([
			['Senior Men', 'Alfa', 'Senior M', 300.5, 300.5, 'M'],
			['Senior Men', 'Beta', 'Senior M', 290, 290, 'M']
		]);
	});

	it('have only the athletes of the finished sessions, as the points do', async () => {
		state.sessions.push({ name: '2', done: false });
		state.athletes[0].sessionName = '2';
		const [rankings, , table] = await exportSheets({ championships: 'U15' });
		expect(rankings.slice(2, 4)).toEqual([[1, 'Beta', '1 / 1', 28, 28, 28, 84], [2, 'Alfa', '0 / 1', 0, 0, 0, 0]]);
		expect(table.slice(1).filter((row) => row[0] === 'U15 Men').map((row) => row[2])).toEqual(['Beta']);
	});

	it('follow the championship filter and the points of the total only', async () => {
		const rows = await exportResults({ championships: 'U15', onlyTotalPoints: 'true' });
		expect(titles(rows)).toEqual(['U15 Men', 'U15 Women', 'U15 Mixed']);
		expect(rows.slice(1, 4)).toEqual([['Rank', 'Team', 'Athletes', 'Points'], [1, 'Beta', '1 / 1', 28], [2, 'Alfa', '1 / 1', 25]]);
	});

	it('have all the championships when none of those selected is in the competition', async () => {
		expect(titles(await exportResults({ championships: 'Senior' }))).toEqual(['Senior Men']);
		const all = ['U15 Men', 'U15 Women', 'U15 Mixed', 'Senior Men'];
		expect(titles(await exportResults({ championships: '' }))).toEqual(all);
		expect(titles(await exportResults({ championships: 'Masters' }))).toEqual(all);
	});

	it('have all the teams, even when the pages show only some of them', async () => {
		state.athletes = Array.from({ length: 30 }, (_, index) => athlete('Senior', 'M', `Team ${index}`, index + 1, 300 - index));
		const options = { teamLimit: '3', pageSize: '5' };
		expect(getScoreboardData('*', options).pages.flatMap((page) => page.rows)).toHaveLength(3);
		expect(await exportResults(options)).toHaveLength(2 + 30);
	});

	it('have their headings in the language of the page', async () => {
		competitionHub.getTranslations.mockReturnValue({ 'Gender.Men': 'Hommes', 'Gender.Women': 'Femmes', 'Gender.Mixed': 'Mixte' });
		expect(titles(await exportResults())).toEqual(['U15 Hommes', 'U15 Femmes', 'U15 Mixte', 'Senior Hommes']);
	});

	it('wait for the GAMX tables only when a championship uses them', async () => {
		const ensure = vi.spyOn(competitionHub, 'ensurePluginPreconditions').mockResolvedValue(false);
		await exportResults();
		expect(ensure).not.toHaveBeenCalled();

		state.championshipMap.Senior.teamScoringSystem = 'GAMX';
		expect(await handleAction({ action: 'exportResults' })).toMatchObject({ success: false, error: 'no_gamx' });
		expect(ensure).toHaveBeenCalledWith(['gamx_zip']);
	});

	it('are refused when there are none', async () => {
		state = null;
		expect(await handleAction({ action: 'exportResults' })).toMatchObject({ success: false, message: 'There are no team results to export.' });
	});
});

describe('the rules of the championship', () => {
	let state;
	const page = (options) => getScoreboardData('*', { lang: 'en', championships: 'U15', ...options }).pages;
	const ranked = (section, options) => page(options).find(({ sectionType }) => sectionType === section).rows;

	beforeEach(() => {
		competitionHub.setLocalFilesDir({ localFilesDir: '/nonexistent' });
		state = database();
		vi.spyOn(competitionHub, 'getDatabaseState').mockImplementation(() => state);
		vi.spyOn(competitionHub, 'getTranslations').mockReturnValue({});
		state.databaseChecksum = `rules-${nextKey}`;
	});

	afterEach(() => vi.restoreAllMocks());

	it.each([
		['ALL_THREE', ['snatchPoints', 'cjPoints', 'totalPoints'], 84],
		['LIFTS_ONLY', ['snatchPoints', 'cjPoints'], 56],
		['TOTAL_ONLY', [], 28]
	])('decide which placings are counted: %s', (teamPointsPolicy, columns, points) => {
		Object.assign(state.championshipMap.U15, { medalPolicy: 'ALL_THREE', teamPointsPolicy });
		expect(page()[0].pointColumns).toEqual(columns);
		expect(ranked('M')[0]).toMatchObject({ teamName: 'Beta', confirmedPoints: points });
	});

	it('decide which teams there are', () => {
		const sections = (settings) => {
			Object.assign(state.championshipMap.U15, settings);
			state.databaseChecksum += 'x';
			return page().map(({ sectionType }) => sectionType);
		};
		expect(sections({ genderedTeamsEnabled: false, mixedTeamEnabled: true })).toEqual(['MF']);
		expect(sections({ genderedTeamsEnabled: true, mixedTeamEnabled: false, mixedMensBestN: 999 })).toEqual(['M', 'F']);
	});

	it('count the athletes who give the most points, not those with the best total', () => {
		const withRanks = (lastName, snatchRank, cleanJerkRank, totalRank) => {
			const result = athlete('U15', 'M', 'Alfa', totalRank, 200);
			return { ...result, lastName, participations: [{ ...result.participations[0], snatchRank, cleanJerkRank }] };
		};
		state.championshipMap.U15.mensBestN = 1;
		state.athletes = [withRanks('A', 9, 5, 4), withRanks('B', 1, 8, 5)];
		expect(ranked('M')[0]).toMatchObject({ countNumerator: 1, confirmedPoints: 28 + 18 + 21 });
	});

	it('do not let an athlete who is still lifting take the place of one who has finished', () => {
		state.sessions.push({ name: '2', done: false });
		state.championshipMap.U15.mensBestN = 1;
		state.athletes = [{ ...athlete('U15', 'M', 'Alfa', 1, 200), sessionName: '2' }, athlete('U15', 'M', 'Alfa', 2, 190)];
		expect(ranked('M')[0]).toMatchObject({ countNumerator: 1, confirmedPoints: 75 });
	});

	it('use the ranks of the medals, which can be for a score, for the points of the total', () => {
		state.championshipMap.U15.snatchCJTotalMedals = false;
		state.athletes[0].participations[0].categoryScoreRank = 1;
		state.athletes[1].participations[0].categoryScoreRank = 2;
		expect(ranked('M').map(({ teamName, confirmedPoints }) => [teamName, confirmedPoints])).toEqual([['Alfa', 28], ['Beta', 25]]);
	});

	it('can include the scores of the athletes without a total', () => {
		const noTotal = { ...athlete('U15', 'M', 'Gamma', 0, 0), bestSnatch: 90 };
		state.athletes = [noTotal];
		state.championshipMap.U15.teamScoringSystem = 'BW_SINCLAIR';
		expect(ranked('M')[0].confirmedScore).toBe(0);

		state.championshipMap.U15.teamScoresWithoutTotal = true;
		state.databaseChecksum += 'x';
		expect(ranked('M')[0].confirmedScore).toBeGreaterThan(90);
	});

	it('use the age that the athlete reaches in the year', () => {
		state.competition.competitionDate = '2026-03-01';
		state.championshipMap.U15.teamScoringSystem = 'QAGE';
		state.athletes = [['Alfa', '1976-01-15'], ['Beta', '1976-12-15']].map(([teamName, fullBirthDate]) => ({ ...athlete('U15', 'M', teamName, 1, 200), fullBirthDate }));
		const [alfa, beta] = ranked('M');
		expect(alfa.confirmedScore).toBe(beta.confirmedScore);
	});
});

describe('the IMWA rules for the Masters', () => {
	let state;
	const master = (teamName, code, rank, changes) => ({ ...athlete('Masters', 'F', teamName, rank, 100), participations: [{ categoryCode: code, teamMember: true, snatchRank: rank, cleanJerkRank: rank, totalRank: rank }], ...changes });
	const points = () => {
		state.databaseChecksum += 'x'; // the rankings are cached
		const [{ pointColumns, rows }] = getScoreboardData('*', { lang: 'en' }).pages;
		return { pointColumns, ...Object.fromEntries(rows.map(({ teamName, confirmedPoints }) => [teamName, confirmedPoints])) };
	};

	beforeEach(() => {
		competitionHub.setLocalFilesDir({ localFilesDir: '/nonexistent' });
		state = {
			databaseChecksum: `imwa-${nextKey}`,
			competition: { competitionName: 'Test', imwa: true },
			sessions: [{ name: '1', done: true, masters: false }],
			ageGroups: [{ active: true, championshipName: 'Masters', minAge: 35, categories: [{ code: 'W35_1' }, { code: 'W35_2' }, { code: 'W35_3' }] }],
			championshipMap: { Masters: { type: 'MASTERS', medalPolicy: 'TOTAL_ONLY', teamPointsPolicy: 'TOTAL_ONLY' } },
			athletes: [
				master('Alone', 'W35_1', 1),
				master('First of 2', 'W35_2', 1), master('Second of 2', 'W35_2', 2),
				master('First of 3', 'W35_3', 1), master('Second of 3', 'W35_3', 2), master('Third of 3', 'W35_3', 3)
			]
		};
		vi.spyOn(competitionHub, 'getDatabaseState').mockImplementation(() => state);
		vi.spyOn(competitionHub, 'getTranslations').mockReturnValue({});
	});

	afterEach(() => vi.restoreAllMocks());

	const reduced = { pointColumns: [], Alone: 23, 'First of 2': 25, 'Second of 2': 23, 'First of 3': 28, 'Second of 3': 25, 'Third of 3': 23 };
	const normal = { ...reduced, Alone: 28, 'First of 2': 28, 'Second of 2': 25 };

	it('give fewer points in the categories with one or two athletes', () => expect(points()).toEqual(reduced));

	it('use the points of the championship', () => {
		Object.assign(state.championshipMap.Masters, { teamPoints1st: 10, teamPoints2nd: 8, teamPoints3rd: 6 });
		expect(points()).toMatchObject({ Alone: 6, 'First of 2': 8, 'Second of 2': 6, 'First of 3': 10 });
	});

	it('only give points for the total, even if there are medals for the lifts', () => {
		Object.assign(state.championshipMap.Masters, { medalPolicy: 'ALL_THREE', teamPointsPolicy: 'ALL_THREE' });
		expect(points()).toEqual(reduced);
	});

	it('count the athletes who weighed in, whether they have a total or are in a team', () => {
		state.athletes.push(master('No total', 'W35_1', 0, { total: 0 }), master('Not weighed in', 'W35_2', 0, { bodyWeight: null, total: 0 }));
		state.athletes.at(-2).participations[0].teamMember = false;
		expect(points()).toMatchObject({ Alone: 25, 'First of 2': 25 });
	});

	it('give points to an athlete below the qualifying total, who is denied the medal but keeps the rank', () => {
		Object.assign(state.championshipMap.Masters, { qualifyingTotalRequiredForMedals: true, qualifyingTotalRequiredForRanking: false });
		for (const category of state.ageGroups[0].categories) category.qualifyingTotal = 110;
		for (const { participations: [participation] } of state.athletes) participation.categoryScoreRank = participation.totalRank;
		expect(points()).toEqual(reduced);
	});

	it('are for the Masters championships and the Masters sessions', () => {
		state.championshipMap.Masters.type = 'DEFAULT';
		expect(points()).toEqual(normal);
		state.sessions[0].masters = true;
		expect(points()).toEqual(reduced);
	});

	it('are not used if the competition does not have them, or uses the IWF rules', () => {
		state.config = { featureSwitches: 'showDecisionsImmediately,tcrrCompliance' };
		expect(points()).toEqual(normal);
		state.config = {};
		state.competition.imwa = false;
		expect(points()).toEqual(normal);
	});
});
