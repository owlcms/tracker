import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ databaseState: null, fopUpdate: null, startOrder: [], asked: [] }));
const TEXTS = { FullNameFormat: '{0}, {1}', Group_number: 'Session {0}', 'Scoreboard.Extra/Invited': '{0}' };

vi.mock('$lib/server/competition-hub.js', () => ({
	competitionHub: {
		logosLoaded: true,
		getDatabaseState: () => state.databaseState,
		getFopUpdate: () => state.fopUpdate,
		getStartOrderEntries: () => state.startOrder,
		getLiftingOrderEntries: () => state.startOrder,
		getSessionStatus: () => ({ isDone: false }),
		getTranslations: () => TEXTS,
		translate: (key) => TEXTS[key] ?? key,
		refreshResources: async (resources) => { state.asked.push(resources); }
	}
}));
vi.mock('$lib/server/flag-resolver.js', () => ({ getFlagUrl: () => null, getFlagHtml: () => '' }));

import { owlcmsBoard } from '$lib/server/owlcms-board.js';
import { medalsBoard } from '$lib/server/owlcms-medals.js';
import { getScoreboardData } from '$lib/server/standard-scoreboard-helpers.js';

const category = (name, gender, maximumWeight) => ({ code: name.replace(/ /g, '_'), categoryName: name, gender, minimumWeight: 10, maximumWeight });
/** an athlete who has finished; `ranks` has [snatch, clean and jerk, total, medal] for each category */
const athlete = (key, sessionName, ranks, more = {}) => ({
	key, sessionName, startNumber: key, lastName: `Name${key}`, firstName: 'A', teamName: 'CAN', bodyWeight: 60, gender: 'F', individualEligibilityStatus: 'ELIGIBLE',
	categoryCode: Object.keys(ranks)[0], bestSnatch: 80, bestCleanJerk: 100, total: 180,
	snatch1ActualLift: '80', snatch2ActualLift: '-85', snatch3ActualLift: '0', cleanJerk1ActualLift: '100', cleanJerk2ActualLift: '-105', cleanJerk3ActualLift: '-105',
	participations: Object.entries(ranks).map(([categoryCode, [snatchRank, cleanJerkRank, totalRank, categoryScoreRank = totalRank]]) => ({ categoryCode, snatchRank, cleanJerkRank, totalRank, categoryScoreRank })),
	...more
});
const medals = (options) => medalsBoard('A', { theme: 'nogrid', public: true, ...options }).properties;
/** { category: 'rank key' of each row } */
const shown = () => Object.fromEntries(medals().medalCategories.map(({ categoryName, leaders }) => [categoryName, leaders.map((row) => `${row.medalRank} ${row.startNumber}`).join(', ')]));

beforeEach(() => {
	state.asked = [];
	state.databaseState = {
		competition: { competitionName: 'Test Meet' },
		championships: [{ name: 'Youth', order: 0, medalPolicy: 'TOTAL_ONLY', scoringSystem: 'TOTAL' }, { name: 'Senior', order: 1, medalPolicy: 'ALL_THREE', scoringSystem: 'TOTAL' }],
		ageGroups: [
			{ key: 'SR_IWF_F_15_999', code: 'SR', championshipName: 'Senior', medals: true, minAge: 15, maxAge: 999, categories: [category('SR F 58', 'F', 58), category('SR F 63', 'F', 63)] },
			{ key: 'U17_U_F_13_17', code: 'U17', championshipName: 'Youth', medals: true, minAge: 13, maxAge: 17, categories: [category('U17 F 58', 'F', 58)] }
		],
		sessions: [{ name: '1', done: true, lastCJDecisionTime: '2026-01-01T10:00:00' }, { name: '2', description: 'SR F 58 B' }],
		athletes: [
			athlete(1, '1', { SR_F_58: [1, 2, 1] }),
			athlete(2, '2', { SR_F_58: [2, 1, 2], U17_F_58: [1, 1, 1] }),
			athlete(3, '2', { SR_F_58: [3, 4, 4] }),
			athlete(4, '2', { SR_F_58: [5, 5, 5] }),
			athlete(5, '2', { SR_F_63: [1, 1, 1] }, { cleanJerk3ActualLift: null })
		]
	};
	state.fopUpdate = { mode: 'SESSION_DONE', sessionName: '2', fopState: 'BREAK', breakType: 'GROUP_DONE' };
});

describe('the medals', () => {
	it('are those of the finished categories of the session, with the athletes of the other sessions', () => {
		// 3 has a medal for the snatch only; 5 has a lift left
		expect(shown()).toEqual({ 'U17 F 58': '1 2', 'SR F 58': '1 1, 2 2, 4 3' });
		expect(medals().groupDescription).toBe('SR F 58 B');
	});

	it('are for the lifts of the championship', () => {
		const [youth, senior] = medals().medalCategories;
		const won = ({ snatchMedal, cleanJerkMedal, medalHighlight }) => [snatchMedal, cleanJerkMedal, medalHighlight];
		expect(won(youth.leaders[0])).toEqual(['', '', 'medal1']);
		expect(senior.leaders.map(won)).toEqual([['medal1', 'medal2', 'medal1'], ['medal2', 'medal1', 'medal2'], ['medal3', '', '']]);
	});

	it('are those of the ceremony while there is one', () => {
		Object.assign(state.fopUpdate, { ceremonyType: 'MEDALS', ceremonySession: '2', ceremonyCategoryCode: 'SR_F_58' });
		expect(Object.keys(shown())).toEqual(['SR F 58']);
		expect(medals().mode).toBe('CEREMONY');
		delete state.fopUpdate.ceremonyCategoryCode;
		state.fopUpdate.ceremonyAgeGroupKey = 'U17_U_F_13_17';
		expect(Object.keys(shown())).toEqual(['U17 F 58']);
		delete state.fopUpdate.ceremonyAgeGroupKey;
		state.fopUpdate.ceremonyChampionship = 'Senior';
		expect(Object.keys(shown())).toEqual(['SR F 58']);
		state.fopUpdate.ceremonyEventType = 'ceremonyDone';
		expect(Object.keys(shown())).toHaveLength(2);
	});

	it('are those of an age group whose category has no body weight limit, when the platform has no session', () => {
		const [, youth] = state.databaseState.ageGroups;
		youth.categories[0].categoryName = 'U17 F';
		state.databaseState.sessions[1] = { name: '2', done: true, lastCJDecisionTime: '2026-01-01T12:00:00' };
		state.fopUpdate = { fopState: 'INACTIVE', ceremonyEventType: 'ceremonyStarted', ceremonyType: 'MEDALS', ceremonyAgeGroupKey: 'U17_U_F_13_17', ceremonyChampionship: 'Youth' };
		expect(Object.keys(shown())).toEqual(['U17 F']);
		expect(medals().mode).toBe('CEREMONY');
	});

	it('are those of all the sessions done when the platform has none', () => {
		state.fopUpdate = {};
		expect(Object.keys(shown())).toEqual(['SR F 58']);
	});

	it('show the ranks of OWLCMS even if they are not those of the results', () => {
		state.databaseState.athletes[0].participations[0].categoryScoreRank = 2;
		state.databaseState.athletes[1].participations[0].categoryScoreRank = 1;
		expect(shown()['SR F 58']).toBe('1 2, 2 1, 4 3');
	});

	it('ask OWLCMS for its database once, and again when it has new ranks', () => {
		state.fopUpdate = { mode: 'CURRENT_ATHLETE', sessionName: '2' };
		medals();
		expect(state.asked).toEqual([]);
		state.fopUpdate = { mode: 'SESSION_DONE', sessionName: '2' };
		medals();
		medals();
		expect(state.asked).toEqual([['database']]);
		state.databaseState.athletes[1].participations[0].totalRank = 3;
		medals();
		expect(state.asked).toHaveLength(2);
	});

	it('have the lifts as OWLCMS shows them', () => {
		const [row] = medals().medalCategories[0].leaders;
		expect(row).toMatchObject({ fullName: 'NAME2, A', bestSnatch: '80', total: '180', category: 'U17 F 58' });
		expect(row.sattempts).toEqual([{ liftStatus: 'good', stringValue: '80' }, { liftStatus: 'fail', stringValue: '(85)' }, { liftStatus: 'fail', stringValue: '-' }]);
	});
});

describe('the other boards', () => {
	beforeEach(() => {
		state.startOrder = state.databaseState.athletes.filter(({ sessionName }) => sessionName === '2')
			.map((entry) => ({ ...entry, athleteKey: String(entry.key), fullName: `NAME${entry.key}`, category: 'SR F 58', entryTotal: entry.key === 2 ? 170 : 0 }));
	});
	const athletes = (type) => owlcmsBoard(type, 'A', { theme: 'nogrid' }).properties.athletes.filter(({ isSpacer }) => !isSpacer);

	it('have a rank for each age group, the youngest first', () => {
		const { element, properties } = owlcmsBoard('multi-age-groups', 'A', { theme: 'nogrid' });
		expect([element, properties.scoreboardType, properties.ageGroups, properties.nbRanks]).toEqual(['resultsfull-template', 'ResultsMultiRanks', ['U17', 'SR'], '2']);
		expect(athletes('multi-age-groups').map(({ medalRanks }) => medalRanks)).toEqual([['1', '2'], ['&nbsp;', '4'], ['&nbsp;', '5'], ['&nbsp;', '1']]);
		expect(athletes('multi-age-groups')[0]).toMatchObject({ snatchRanks: ['1', '2'], cleanJerkRanks: ['1', '1'] });
	});

	it('have the same ranks in the theme of the tracker', () => {
		state.startOrder.splice(1, 0, { isSpacer: true });
		state.fopUpdate.leaders = [{ ...state.databaseState.athletes[0], athleteKey: '1' }];
		const data = getScoreboardData('multi-age-groups', 'A', { theme: 'responsive' });
		expect(data.ageGroups).toEqual(['U17', 'SR']);
		expect(data.sortedAthletes.map(({ medalRanks }) => medalRanks)).toEqual([['1', '2'], undefined, ['', '4'], ['', '5'], ['', '1']]);
		expect(data.sortedAthletes[0]).toMatchObject({ snatchRanks: ['1', '2'], cleanJerkRanks: ['1', '1'] });
		expect(data.leaders[0]).toMatchObject({ snatchRanks: ['', '1'], cleanJerkRanks: ['', '2'], medalRanks: ['', '1'] });
		expect(getScoreboardData('session-results', 'A', {}).ageGroups).toBe(null);
	});

	it('have a rank for each championship in a masters session', () => {
		state.databaseState.sessions[1].masters = true;
		expect(owlcmsBoard('multi-age-groups', 'A', { theme: 'nogrid' }).properties.ageGroups).toEqual(['Youth', 'Senior']);
	});

	it('have the entry totals in the start list', () => {
		const { element, properties } = owlcmsBoard('start-list', 'A', { theme: 'nogrid', public: true });
		expect([element, properties.stylesDir]).toEqual(['startlist-template', 'nogrid/css-public']);
		expect(athletes('start-list').map(({ entryTotal }) => entryTotal)).toEqual(['170', '-', '-', '-']);
	});
});
