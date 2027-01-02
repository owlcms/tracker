import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ databaseState: null, fopUpdate: null, startOrder: [], liftingOrder: [] }));

const TEXTS = {
	'Scoreboard.Name': 'Name',
	'Scoreboard.LiftingOrder': 'Lifting Order',
	'Scoreboard.RankingOrder': 'Ranking',
	'Scoreboard.GroupLiftType': 'Session {0} {1}',
	'Scoreboard.DescriptionLiftTypeFormat': '{0} {1}',
	'Scoreboard.AttemptsDone': '{0,choice,0#no attempts|1#one attempt|1<{0} attempts} done.',
	AbbreviatedNameFormat: '{0}, {1}',
	AttemptBoard_attempt_number: 'attempt {0}',
	Snatch: 'Snatch',
	Clean_and_Jerk: 'Clean & Jerk'
};

vi.mock('$lib/server/competition-hub.js', () => ({
	competitionHub: {
		logosLoaded: false,
		ensurePluginPreconditions: async () => true,
		getDatabaseState: () => state.databaseState,
		getFopUpdate: () => state.fopUpdate,
		getStartOrderEntries: () => state.startOrder,
		getLiftingOrderEntries: () => state.liftingOrder,
		getSessionStatus: () => ({ isDone: false }),
		getTranslations: () => TEXTS,
		translate: (key) => TEXTS[key] ?? key
	}
}));

vi.mock('$lib/server/flag-resolver.js', () => ({ getFlagUrl: () => null, getFlagHtml: () => '' }));

import { formatText, owlcmsBoard, withOwlcmsBoard } from '$lib/server/owlcms-board.js';

const good = (weight) => ({ liftStatus: 'good', stringValue: String(weight) });
const bad = (weight) => ({ liftStatus: 'bad', stringValue: `(${weight})` });
const request = (weight, liftStatus = 'request') => ({ liftStatus, stringValue: String(weight) });
const athlete = (key, categoryCode, sattempts, more = {}) => ({
	key, athleteKey: key, startNumber: Number(key), fullName: `ATHLETE ${key}`, teamName: 'CAN', category: categoryCode.replace('_', ' '), categoryCode,
	subCategory: 'A', eligibleForIndividualRanking: true, individualEligibilityStatus: 'ELIGIBLE', sattempts, cattempts: [], ...more
});
const category = (code, minimumWeight, maximumWeight) => ({ code, categoryName: code.replace('_', ' '), minimumWeight, maximumWeight });

const board = (type, options) => owlcmsBoard(type, 'A', { theme: 'owlcms', ...options });
/** the order of the rows, with - for a separator */
const rows = (type, options) => board(type, options).properties.athletes.map((row) => (row.isSpacer ? '-' : row.startNumber)).join(' ');

beforeEach(() => {
	state.databaseState = {
		competition: { name: 'Test Meet' },
		ageGroups: [{ code: 'SR', championshipName: 'Senior', categories: [category('SR_F58', 53, 58), category('SR_F63', 58, 63)] }],
		championships: [], athletes: []
	};
	state.fopUpdate = { mode: 'CURRENT_ATHLETE', fopState: 'CURRENT_ATHLETE_DISPLAYED', sessionName: '1', currentAthleteKey: '2', attemptNumber: '2', fullName: 'ATHLETE 2', startNumber: '2', weight: '82', leaders: [] };
	state.startOrder = [
		athlete('1', 'SR_F58', [good(80), request(84)], { rawSnatchRank: 2 }),
		athlete('2', 'SR_F58', [bad(81), request(82, 'current')], { rawSnatchRank: 0, classname: 'current' }),
		athlete('3', 'SR_F58', [good(83), request(85, 'next')], { rawSnatchRank: 1, classname: 'next' }),
		athlete('4', 'SR_F63', [good(90), request(92)], { rawSnatchRank: 1 })
	];
	state.liftingOrder = [1, 0, 2, 3].map((index) => state.startOrder[index]);
});

describe('the rows of the OWLCMS board', () => {
	it('are in the order of each scoreboard', () => {
		expect(rows('session-results')).toBe('- 1 2 3 - 4');
		expect(rows('lifting-order')).toBe('- 2 1 3 4');
		// without a good lift, an athlete is last in the category
		expect(rows('rankings')).toBe('- 3 1 2 - 4');
	});

	it('have the attempts, and the athlete who lifts', () => {
		const [, , current] = board('session-results').properties.athletes;
		expect(current.sattempts).toEqual([
			{ liftStatus: 'fail', stringValue: '(81)' },
			{ liftStatus: 'request', className: ' current blink', stringValue: '82' },
			{ liftStatus: 'empty', stringValue: '' }
		]);
		expect(current.classname).toBe(' current');
	});

	it('do not blink while the decision is shown', () => {
		state.fopUpdate.fopState = 'DECISION_VISIBLE';
		const [, , current] = board('session-results').properties.athletes;
		expect([current.classname, current.sattempts[1].className]).toEqual(['', '']);
	});
});

describe('the themes', () => {
	it('start as the scoreboards of OWLCMS do', () => {
		const shown = (type, options) => {
			const { currentAttempt, showLeaders, showRecords, showDecisionSection } = board(type, options).properties;
			return { currentAttempt, showLeaders, showRecords, showDecisionSection };
		};
		expect(shown('session-results')).toEqual({ currentAttempt: true, showLeaders: true, showRecords: true, showDecisionSection: false });
		expect(shown('session-results', { public: true })).toEqual({ currentAttempt: false, showLeaders: true, showRecords: true, showDecisionSection: true });
		expect(shown('session-results', { video: true })).toEqual({ currentAttempt: false, showLeaders: true, showRecords: true, showDecisionSection: true });
		expect(shown('session-results', { grid: true })).toEqual(shown('session-results'));
		expect(shown('rankings')).toMatchObject({ showLeaders: false, showRecords: false });
		state.fopUpdate.decisionSectionOnWarmupScoreboard = 'true';
		expect(shown('session-results', { showDecisionSection: 'auto' }).showDecisionSection).toBe(true);
		expect(shown('session-results', { showDecisionSection: 'false' }).showDecisionSection).toBe(false);
	});

	it('use the style sheets with their name', () => {
		expect(board('rankings', { public: true })).toMatchObject({
			attributes: { 'ranking-order': 'true', 'always-category-header': 'true' }, properties: { stylesDir: 'owlcms/css-public', scoreboardType: 'ResultsRankingOrder' }
		});
		expect(board('session-results')).toMatchObject({ attributes: {}, properties: { stylesDir: 'owlcms/css', scoreboardType: 'Results', video: false } });
		expect(board('session-results', { grid: 'true' }).properties).toMatchObject({ stylesDir: 'owlcms/css-grid', video: false, sizeOverride: '' });
		for (const [theme, used] of [['owlcms', 'owlcms'], ['responsive', 'owlcms'], ['deleted', 'owlcms']]) {
			expect(board('session-results', { theme, public: true }).properties).toMatchObject({ stylesDir: `${used}/css-public`, video: false });
			expect(board('session-results', { theme, video: true, public: true }).properties).toMatchObject({ stylesDir: `${used}/css-video`, video: true });
		}
		expect(board('rankings', { video: true })).toMatchObject({
			attributes: { 'always-category-header': 'true' }, properties: { stylesDir: 'owlcms/css-video', video: true, twOverride: '--clubWidth:9em;' }
		});
	});

	it('say which lift it is, and how many are done in the warmup area', () => {
		expect(board('session-results').properties).toMatchObject({ groupInfo: 'Session 1 Snatch', liftsDone: ' \u2013 4 attempts done.', attempt: 'attempt 2' });
		expect(board('session-results', { public: true }).properties.liftsDone).toBe('');
	});
});

describe('the sizes, the columns and the names', () => {
	const sizesOf = (options) => {
		const { sizeOverride, twOverride } = board('session-results', options).properties;
		return [sizeOverride, twOverride];
	};

	it('are those of the place when nothing is chosen', () => {
		expect(sizesOf({ video: true, fontSize: '', teamWidth: null })).toEqual([' --tableFontSize:1.35em;', '--clubWidth:9em;']);
		expect(sizesOf({ fontSize: 'red;' })).toEqual(['', '']);
		expect(board('session-results', { columnBirth: 'auto' }).columnRules).toBe('');
		state.fopUpdate.showLiftRanks = 'true';
		expect(board('session-results', { columnLiftRanks: 'auto' }).properties.showLiftRanks).toBe(true);
	});

	it('have the sizes of the settings, or of an address of OWLCMS', () => {
		expect(sizesOf({ video: true, fontSize: 1.2, teamWidth: 8 })).toEqual([' --tableFontSize:1.2em;', '--clubWidth:8em;']);
		expect(sizesOf({ fontSize: 1.2, em: '1.5', tw: '10.5' })).toEqual([' --tableFontSize:1.5em;', '--clubWidth:10.5em;']);
	});

	it('show and hide the columns', () => {
		state.fopUpdate.showLiftRanks = 'true';
		const { columnRules, properties } = board('session-results', { columnBirth: 'hide', columnCustom1: 'show', columnBodyWeight: 'show', columnLiftRanks: 'hide' });
		expect(columnRules).toContain('--birthWidth: 0px !important');
		expect(columnRules).toMatch(/orientation: landscape[^@]*--custom1Width: max-content/);
		// the component has its own rules to show these
		expect(columnRules).not.toContain('bodyWeight');
		expect(properties).toMatchObject({ showBodyWeight: true, showLiftRanks: false });
	});

	it('have initials for the first names of a long name only', () => {
		const [lastName, firstName] = ['Montgomery-Featherstonehaugh', 'Jean-François Maximilien'];
		const fullName = `${lastName.toUpperCase()}, ${firstName}`;
		Object.assign(state.startOrder[1], { lastName, firstName, fullName });
		state.fopUpdate.fullName = fullName;
		const names = (options) => {
			const { athletes, fullName: top } = board('session-results', options).properties;
			return [athletes[1].fullName, athletes[2].fullName, top];
		};
		const short = 'MONTGOMERY-FEATHERSTONEHAUGH, J.-F. M.';
		expect(names({})).toEqual(['ATHLETE 1', fullName, fullName]);
		expect(names({ abbreviatedName: true })).toEqual(['ATHLETE 1', short, short]);
		const data = { status: 'ready', currentAttempt: { fullName }, decisionBlock: { athlete: { fullName } } };
		expect(withOwlcmsBoard('session-results', 'A', { theme: 'owlcms', abbreviatedName: true }, data))
			.toMatchObject({ currentAttempt: { fullName: short }, decisionBlock: { athlete: { fullName: short } } });
	});
});

it('the responsive theme keeps its data, and the others have the board instead of the rows', () => {
	const data = { status: 'ready', sortedAthletes: [1], leaders: [2], records: [3], mode: 'WAIT' };
	expect(withOwlcmsBoard('rankings', 'A', { theme: 'responsive' }, data)).toBe(data);
	const changed = withOwlcmsBoard('rankings', 'A', { theme: 'owlcms' }, data);
	expect(Object.keys(changed).sort()).toEqual(['board', 'mode', 'status']);
});

it('a text can have the choices of Java', () => {
	const text = TEXTS['Scoreboard.AttemptsDone'];
	expect([0, 1, 2].map((count) => formatText(text, count))).toEqual(['no attempts done.', 'one attempt done.', '2 attempts done.']);
});
