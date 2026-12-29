import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import { competitionHub } from '@owlcms/tracker-core';
import { getScoreboardData, handleAction } from '../helpers.data.js';

// The Norwegian team championships of 2024, as received from OWLCMS: five women or five men in each team, in ten sessions
const { database } = JSON.parse(readFileSync('tests/fixtures/attempt-bar-visibility/2025-12-18T13-52-13-909-DATABASE.json', 'utf8'));
const WOMEN = ['AK Bjørgvin', 'Spydeberg Atletene', 'Tambarskjelvar IL', 'Trondheim AK'];
const MEN = ['AK Bjørgvin', 'Hitra VK', 'Spydeberg Atletene', 'Tambarskjelvar IL'];
const options = { lang: 'en', scoringSystem: 'Sinclair', allAthletes: true, fixedTeamOrder: true };

async function exportResults(changes = {}) {
	const result = await handleAction({ action: 'exportResults', options: { ...options, ...changes } });
	expect(result).toMatchObject({ success: true, filename: expect.stringMatching(/^Team_Results_[\d-]+\.xlsx$/) });
	const workbook = new ExcelJS.Workbook();
	await workbook.xlsx.load(Buffer.from(result.buffer, 'base64'));
	return workbook.worksheets;
}

/** the titles and the names of the teams, which are the merged rows under the two rows of headers */
function headings(sheet) {
	const names = [];
	sheet.eachRow((row, number) => { if (number > 2 && row.getCell(1).isMerged) names.push(row.getCell(1).value); });
	return names;
}

const athleteRows = (sheet) => sheet.getRows(2, sheet.rowCount - 1);

describe('the exported results of a team competition', () => {
	beforeEach(() => {
		competitionHub.setLocalFilesDir({ localFilesDir: '/nonexistent' });
		competitionHub.handleFullCompetitionData(structuredClone(database));
		vi.spyOn(competitionHub, 'getTranslations').mockReturnValue({});
	});

	afterEach(() => vi.restoreAllMocks());

	it.each(['Current', 'F', 'M'])('have all the teams and athletes of all the sessions, when the scoreboard shows %s', async (gender) => {
		const [, grouped, table] = await exportResults({ gender });

		expect([grouped.name, table.name]).toEqual(['Scoreboard Format', 'Simple Table']);
		expect(headings(grouped)).toEqual(['Women', ...WOMEN, 'Men', ...MEN]);
		expect(new Set(athleteRows(table).map((row) => row.getCell(3).value)).size).toBe(database.athletes.length);
	});

	it('start with the teams in winning order, women then men', async () => {
		const [summary] = await exportResults();
		const rows = [];
		summary.eachRow((row) => rows.push([1, 2, 3].map((col) => { const { value } = row.getCell(col); return typeof value === 'number' ? Math.round(value) : value; })));

		expect(summary.name).toBe('Team Rankings');
		expect(rows).toEqual([
			['Women', null, null], ['Rank', 'Team', 'Score'],
			[1, 'Spydeberg Atletene', 1063], [2, 'Tambarskjelvar IL', 1028], [3, 'AK Bjørgvin', 1010], [4, 'Trondheim AK', 835],
			['Men', null, null], ['Rank', 'Team', 'Score'],
			[1, 'AK Bjørgvin', 1595], [2, 'Hitra VK', 1575], [3, 'Spydeberg Atletene', 1428], [4, 'Tambarskjelvar IL', 1302]
		]);
	});

	it('break ties of team points by the best places, and show whole points', async () => {
		const [first, second, ...others] = competitionHub.getDatabaseState().athletes.filter((athlete) => athlete.gender === 'F').map((athlete) => ({ ...athlete }));
		// 28 points each: a first place for the second team, and a 28-point third place for the other
		const place = (athlete, teamName, totalRank) => ({ ...athlete, teamName, participations: [{ ...athlete.participations[0], totalRank }] });
		vi.spyOn(competitionHub, 'getDatabaseState').mockReturnValue({
			competition: { teamPoints1st: 28, teamPoints2nd: 25, teamPoints3rd: 28 },
			athletes: [place(first, 'Alfa', 3), place(second, 'Beta', 1), ...others.slice(0, 1).map((athlete) => place(athlete, 'Gamma', 2))]
		});

		const [summary] = await exportResults({ scoringSystem: 'TeamPoints' });
		const rows = [];
		summary.eachRow((row, number) => { if (number > 2) rows.push(row.values.slice(1, 4)); });
		expect(rows).toEqual([[1, 'Beta', 28], [2, 'Alfa', 28], [3, 'Gamma', 25]]);
	});

	it('have the scores of the scoreboard', async () => {
		const [, grouped] = await exportResults();
		const scores = [];
		grouped.eachRow((row, number) => { if (number > 2 && WOMEN.concat(MEN).includes(row.getCell(1).value)) scores.push(row.getCell(16).value); });

		const shown = ['F', 'M'].flatMap((gender) => getScoreboardData('A', { ...options, gender }).teams.map((team) => team.teamScore));
		expect(scores).toEqual(shown);
	});

	it('have numbers that Excel can add, and failed attempts crossed out', async () => {
		const [,, table] = await exportResults();
		const row = athleteRows(table).find((candidate) => candidate.getCell(3).value === 'ØKLAND, Hanna');
		expect([6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((col) => row.getCell(col).value)).toEqual([2001, 50, 52, 52, 52, 62, 65, 67, 65, 117]);
		expect([7, 8, 9].map((col) => Boolean(row.getCell(col).font?.strike))).toEqual([false, true, false]);
	});

	it('have the mixed teams when the gender is MF', async () => {
		const [, grouped, table] = await exportResults({ gender: 'MF' });

		expect(headings(grouped)).toEqual([...new Set([...WOMEN, ...MEN])].sort());
		expect(athleteRows(table)).toHaveLength(database.athletes.length);
	});

	it('have what is being lifted on all the platforms', async () => {
		const [first, second] = [database.athletes[0], database.athletes.at(-1)];
		const live = { A: [first, '201'], B: [second, '202'] };
		vi.spyOn(competitionHub, 'getAvailableFOPs').mockReturnValue(['A', 'B']);
		vi.spyOn(competitionHub, 'getFopUpdate').mockReturnValue({ fopState: 'CURRENT_ATHLETE_DISPLAYED' });
		vi.spyOn(competitionHub, 'getSessionAthletes').mockImplementation(({ fopName }) => {
			const [athlete, bestSnatch] = live[fopName];
			const { teamName } = competitionHub.getDatabaseState().athletes.find(({ key }) => key === athlete.key);
			return [{ athleteKey: athlete.key, fullName: `On ${fopName}`, teamName, gender: athlete.gender, bestSnatch }];
		});

		const [,, table] = await exportResults();
		const snatches = Object.fromEntries(athleteRows(table).map((row) => [row.getCell(3).value, row.getCell(10).value]));
		expect(snatches).toMatchObject({ 'On A': 201, 'On B': 202 });
	});

	it('count all the athletes of a team that has more than ten', async () => {
		const state = competitionHub.getDatabaseState();
		vi.spyOn(competitionHub, 'getDatabaseState').mockReturnValue({ ...state, athletes: state.athletes.map((athlete) => ({ ...athlete, teamName: 'Norge' })) });

		const [, grouped, table] = await exportResults();
		const total = athleteRows(table).reduce((sum, row) => sum + (row.getCell(16).value || 0), 0);
		const teams = [];
		grouped.eachRow((row) => { if (row.getCell(1).value === 'Norge') teams.push(row.getCell(16).value); });
		expect(teams).toHaveLength(2);
		expect(teams[0] + teams[1]).toBeCloseTo(total, 1);
	});

	it('wait for the GAMX tables, which OWLCMS only sends when they are asked for', async () => {
		const ensure = vi.spyOn(competitionHub, 'ensurePluginPreconditions').mockResolvedValue(true);
		await exportResults();
		expect(ensure).not.toHaveBeenCalled();

		await exportResults({ scoringSystem: 'GAMX-M' });
		expect(ensure).toHaveBeenCalledWith(['gamx_zip']);

		ensure.mockResolvedValue(false);
		expect(await handleAction({ action: 'exportResults', options: { ...options, scoringSystem: 'GAMX' } })).toMatchObject({ success: false, error: 'no_gamx' });
	});

	it('are refused when there are none', async () => {
		vi.spyOn(competitionHub, 'getDatabaseState').mockReturnValue(null);
		expect(await handleAction({ action: 'exportResults', options })).toMatchObject({ success: false, message: 'There are no team results to export.' });
	});
});
