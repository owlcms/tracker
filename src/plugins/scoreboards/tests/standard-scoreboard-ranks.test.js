import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
	databaseState: null,
	fopUpdate: null,
	entries: [],
	translationsByLocale: {
		en: {
			'Results.DSQ': 'DSQ',
			'Results.DNQ': 'DNQ',
			'Results.DNF': 'DNF',
			'Results.Extra/Invited': 'ext.'
		},
		fr: {
			'Results.DSQ': 'DSQ',
			'Results.DNQ': 'NQ',
			'Results.DNF': 'DNF',
			'Results.Guest': 'inv.',
			'Results.Extra': 'HC',
			'Results.Extra/Invited': 'inv.'
		},
		ru: {
			'Results.DSQ': 'DSQ',
			'Results.DNQ': 'НКВ',
			'Results.DNF': 'DNF',
			'Results.Extra/Invited': 'в/к'
		}
	}
}));

vi.mock('$lib/server/competition-hub.js', () => ({
	competitionHub: {
		getDatabaseState: vi.fn(() => state.databaseState),
		getFopUpdate: vi.fn(() => state.fopUpdate),
		getStartOrderEntries: vi.fn(() => state.entries),
		getLiftingOrderEntries: vi.fn(() => state.entries),
		getSessionStatus: vi.fn(() => ({ isDone: false })),
		getTranslations: vi.fn(({ locale = 'en' } = {}) => state.translationsByLocale[locale] || {}),
		translate: vi.fn((key, lang = 'en') => state.translationsByLocale[lang]?.[key] ?? `!${key}`)
	}
}));

import { getScoreboardData } from '$lib/server/standard-scoreboard-helpers.js';

describe('standard scoreboard rank label localization and sorting', () => {
	beforeEach(() => {
		state.databaseState = {
			competition: { name: 'Test Meet', imwa: false },
			ageGroups: [{
				code: 'SR',
				championshipName: 'Senior',
				categories: [{ code: 'SR_F77', categoryName: 'SR F 77', qualifyingTotal: 185 }]
			}],
			athletes: []
		};
		state.fopUpdate = {
			lastUpdate: 100,
			groupName: 'A',
			leaders: []
		};
		state.entries = [
			{
				key: '1',
				athleteKey: '1',
				fullName: 'BELOW, QT',
				category: 'SR F 77',
				categoryCode: 'SR_F77',
				sessionName: 'A',
				eligibleForIndividualRanking: true,
				individualEligibilityStatus: 'ELIGIBLE',
				snatch1ActualLift: 80, snatch2ActualLift: -80, snatch3ActualLift: -80,
				cleanJerk1ActualLift: 100, cleanJerk2ActualLift: -100, cleanJerk3ActualLift: -100,
				rawBestSnatch: 80, rawTotal: 180,
				bestSnatch: '80', bestCleanJerk: '100', total: '180',
				rawSnatchRank: 2, rawCleanJerkRank: 2, rawTotalRank: -1, rawMedalRank: -1,
				snatchRank: '2', cleanJerkRank: '2', totalRank: 'DNQ', medalRank: 'DNQ'
			},
			{
				key: '2',
				athleteKey: '2',
				fullName: 'WINNER, ONE',
				category: 'SR F 77',
				categoryCode: 'SR_F77',
				sessionName: 'A',
				eligibleForIndividualRanking: true,
				individualEligibilityStatus: 'ELIGIBLE',
				snatch1ActualLift: 90, snatch2ActualLift: -90, snatch3ActualLift: -90,
				cleanJerk1ActualLift: 110, cleanJerk2ActualLift: -110, cleanJerk3ActualLift: -110,
				rawBestSnatch: 90, rawTotal: 200,
				bestSnatch: '90', bestCleanJerk: '110', total: '200',
				rawSnatchRank: 1, rawCleanJerkRank: 1, rawTotalRank: 1, rawMedalRank: 1,
				snatchRank: '1', cleanJerkRank: '1', totalRank: '1', medalRank: '1'
			},
			{
				key: '3',
				athleteKey: '3',
				fullName: 'BOMBED, OUT',
				category: 'SR F 77',
				categoryCode: 'SR_F77',
				sessionName: 'A',
				eligibleForIndividualRanking: true,
				individualEligibilityStatus: 'ELIGIBLE',
				snatch1ActualLift: -75, snatch2ActualLift: -75, snatch3ActualLift: -75,
				cleanJerk1ActualLift: null, cleanJerk2ActualLift: null, cleanJerk3ActualLift: null,
				rawBestSnatch: 0, rawTotal: 0,
				bestSnatch: '-', bestCleanJerk: '-', total: '-',
				rawSnatchRank: 0, rawCleanJerkRank: 0, rawTotalRank: 0, rawMedalRank: 0,
				snatchRank: 'DNF', cleanJerkRank: '-', totalRank: 'DNF', medalRank: 'DNF'
			},
			{
				key: '4',
				athleteKey: '4',
				fullName: 'GUEST, INVITED',
				category: 'SR F 77',
				categoryCode: 'SR_F77',
				sessionName: 'A',
				eligibleForIndividualRanking: false,
				individualEligibilityStatus: 'OOC_INVITED',
				bestSnatch: '85', bestCleanJerk: '105', total: '190',
				rawSnatchRank: -1, rawCleanJerkRank: -1, rawTotalRank: -1, rawMedalRank: -1,
				snatchRank: 'ext.', cleanJerkRank: 'ext.', totalRank: 'ext.', medalRank: 'ext.'
			}
		];
	});

	it('localizes DNQ, DNF, and Extra/Invited ranks in the requested scoreboard language and sorts ranked lifters first', () => {
		const frData = getScoreboardData('rankings', 'A', { lang: 'fr' });
		expect(frData.sortedAthletes[0]).toMatchObject({ fullName: 'WINNER, ONE', totalRank: '1', medalRank: '1' });
		const byNameFr = Object.fromEntries(frData.sortedAthletes.map((a) => [a.fullName, a]));
		expect(byNameFr['BELOW, QT']).toMatchObject({ snatchRank: '2', cleanJerkRank: '2', totalRank: 'NQ', medalRank: 'NQ' });
		expect(byNameFr['BOMBED, OUT']).toMatchObject({ snatchRank: 'DNF', cleanJerkRank: '-', totalRank: 'DNF', medalRank: 'DNF' });
		expect(byNameFr['GUEST, INVITED']).toMatchObject({ snatchRank: 'inv.', totalRank: 'inv.', medalRank: 'inv.' });

		const ruData = getScoreboardData('rankings', 'A', { lang: 'ru' });
		const byNameRu = Object.fromEntries(ruData.sortedAthletes.map((a) => [a.fullName, a]));
		expect(byNameRu['BELOW, QT']).toMatchObject({ totalRank: 'НКВ', medalRank: 'НКВ' });
		expect(byNameRu['GUEST, INVITED']).toMatchObject({ totalRank: 'в/к', medalRank: 'в/к' });
	});
});
