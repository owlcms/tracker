import { beforeEach, describe, expect, it, vi } from 'vitest';

const hub = vi.hoisted(() => ({
	getFopUpdate: vi.fn(), getDatabaseState: vi.fn(), getTranslations: vi.fn(), getSessionStatus: vi.fn(), getSessionAthletes: vi.fn()
}));
vi.mock('$lib/server/competition-hub.js', () => ({ competitionHub: hub }));
vi.mock('$lib/server/flag-resolver.js', () => ({
	getFlagUrl: (team) => (team ? `/local/flags/${team}.svg` : null),
	getPictureUrl: () => null
}));

import { getScoreboardData } from '../helpers.data.js';

const translations = {
	KgSymbol: '\\u00a0kg',
	AttemptBoard_lift_attempt_number: '{1} #{0}',
	'AttemptBoard_lift.SNATCH': 'Snatch',
	'AttemptBoard_lift.CLEANJERK': 'Clean & Jerk',
	'AttemptBoard.TeamFormat': '{0, choice, 0#{1}|1#{1} {2}|2#{1} {3}|3#{1} {2} {3}}',
	'Attempt.NameWithCode': '{0} ({1})',
	'Results.Guest': 'Guest',
	'Results.Extra': 'Extra',
	Group_number_done: 'Session {0} done.',
	'PublicMsg.GroupDone': 'Session Done',
	'PublicMsg.JuryDeliberation': 'Jury Deliberation',
	'Record.SNATCH': 'Snatch',
	'Record.TOTAL': 'Total',
	'Scoreboard.NewRecord(s)': '{0, choice, 1#New Record|1<New Records}',
	'Scoreboard.RecordAttempt(s)': '{0, choice, 1#Record Attempt|1<Record Attempts}'
};

const lift = (liftStatus, stringValue = '') => ({ liftStatus, stringValue });
const athlete = (athleteKey, fullName, more = {}) => ({
	athleteKey, fullName, teamName: 'CAN', category: 'W 63', startNumber: athleteKey,
	sattempts: [lift('good', '80'), lift('current', '84'), lift('empty')], cattempts: [], ...more
});
const ann = athlete(7, 'SMITH, Ann');
const bea = athlete(8, 'Jones, Bea');

let database;
function board(update = {}, { athletes = [ann, bea], options = {} } = {}) {
	hub.getSessionAthletes.mockReturnValue(athletes);
	hub.getFopUpdate.mockReturnValue({
		fop: 'A', mode: 'CURRENT_ATHLETE', fopState: 'CURRENT_ATHLETE_DISPLAYED', currentAthleteKey: 7, sessionName: 'M1',
		attemptNumber: 2, liftTypeKey: 'SNATCH', weight: 84, barWeight: 15, ...update
	});
	return getScoreboardData('A', options).board;
}
const state = (...values) => board(...values).state;

beforeEach(() => {
	database = { competition: { name: 'Nationals' } };
	hub.getDatabaseState.mockImplementation(() => database);
	hub.getTranslations.mockReturnValue(translations);
	hub.getSessionStatus.mockReturnValue({ isDone: false });
});

describe('the OWLCMS attempt board', () => {
	it('shows the athlete and the attempt', () => {
		expect(state()).toMatchObject({
			mode: 'CURRENT_ATHLETE', lastName: 'SMITH', firstName: 'Ann', teamName: 'CAN', teamFlagImg: "<img src='/local/flags/CAN.svg'>",
			startNumber: 7, category: 'W 63', attempt: 'Snatch #2', weight: '84', recordMessage: '', nameSizeOverride: ''
		});
		expect(state({ attemptNumber: 4, liftTypeKey: 'CLEANJERK' }).attempt).toBe('Clean & Jerk #1');
		expect(board().properties).toMatchObject({ stylesDir: 'owlcms/css', kgSymbol: '\u00a0kg', sheetAddresses: null });
		expect(board({}, { options: { theme: 'owlcms', public: true } }).properties.stylesDir).toBe('owlcms/css-public');
	});

	it('is the same with the theme that adapts to the screen, in its colors', () => {
		const owlcms = board({}, { options: { theme: 'owlcms' } });
		const responsive = board({}, { options: { theme: 'responsive' } });
		expect(responsive).toEqual({ ...owlcms, colorRules: expect.stringContaining('--athleteAttemptWeightColor: #4ade80') });
		expect(owlcms.colorRules).toBe('');
		expect(board({}, { options: { theme: 'responsive', video: true } }).colorRules).toBe('');
	});

	it('has no missing text in any mode', () => {
		for (const mode of ['WAIT', 'CURRENT_ATHLETE', 'INTRO_COUNTDOWN', 'LIFT_COUNTDOWN', 'LIFT_COUNTDOWN_CEREMONY', 'INTERRUPTION', 'SESSION_DONE', 'CEREMONY']) {
			for (const athletes of [[], [ann]]) {
				for (const [field, value] of Object.entries(state({ mode }, { athletes }))) expect(value ?? `${mode} ${field}`).toBe(value);
			}
		}
	});

	it('waits when there is no athlete or no weight', () => {
		for (const waiting of [state({ mode: 'WAIT' }), state({}, { athletes: [] }), state({ weight: 0 })]) {
			expect(waiting).toMatchObject({ mode: 'WAIT', competitionName: 'Nationals', lastName: '' });
		}
	});

	it('uses smaller letters for a long name, and says who is out of competition', () => {
		expect(state({}, { athletes: [athlete(7, 'FEATHERSTONEHAUGH-SMITH, Ann')] }).nameSizeOverride).toContain('8vh');
		expect(state({}, { athletes: [athlete(7, 'SMITH, Ann', { individualEligibilityStatus: 'OOC_INVITED' })] }).firstName).toBe('Ann (Guest)');
	});

	it('adds the information of the athlete to the team when OWLCMS does', () => {
		const athletes = [athlete(7, 'SMITH, Ann', { custom1: 'Quebec', custom2: '' })];
		expect(state({}, { athletes }).teamName).toBe('CAN');
		database.config = { featureSwitches: 'customTeamName' };
		expect(state({}, { athletes }).teamName).toBe('CAN Quebec');
	});

	it('stays on the athlete who lifted while the decision is shown', () => {
		const decided = { fopState: 'DECISION_VISIBLE', currentAthleteKey: 8, weight: 90, decisionLift: { athleteKey: 7, liftIndex: 1, weight: '84' } };
		expect(state(decided)).toMatchObject({ lastName: 'SMITH', attempt: 'Snatch #2', weight: '84' });
		expect(state({ ...decided, recordKind: 'attempt' })).toMatchObject({ recordAttempt: false, recordMessage: '' });
	});

	it('shows the plates, unless they are not wanted', () => {
		const platformEquipment = { nbL_20: 1, nbL_10: 1, nbS_2: 1, nbS_1: 1, nbC_2_5: 1 };
		expect(state({ platformEquipment }).platesHtml).toContain('<');
		expect(state({ platformEquipment }, { options: { showPlates: false } }).platesHtml).toBe('');
	});
});

describe('the record banner', () => {
	const recordList = [
		{ recordName: 'National', recordLift: 'SNATCH', ageGrp: 'SR', bwCatString: '63' },
		{ recordName: 'National', recordLift: 'TOTAL', ageGrp: 'SR', bwCatString: '63' }
	];

	it('names the records', () => {
		expect(state({ recordKind: 'attempt', recordList: recordList.slice(0, 1) })).toMatchObject({
			recordAttempt: true, recordBroken: false, recordMessage: 'Record Attempt \u2013 National Snatch SR 63', recordMessageSpeed: 10
		});
		expect(state({ recordKind: 'new', recordList })).toMatchObject({
			recordAttempt: false, recordBroken: true, recordMessage: 'New Records \u2013 National Snatch SR 63, National Total SR 63', recordMessageSpeed: 15
		});
	});

	it('only says that there is one when OWLCMS does not send which', () => {
		expect(state({ recordKind: 'new' }).recordMessage).toBe('New Record');
	});

	it('is not shown when there is none, nor when OWLCMS does not show records', () => {
		expect(state({ recordKind: 'none', recordList: [] })).toMatchObject({ recordAttempt: false, recordBroken: false });
		database.config = { featureSwitches: 'disableRecordHighlight' };
		expect(state({ recordKind: 'new', recordList }).recordBroken).toBe(false);
	});
});

describe('the breaks', () => {
	it('show the session and what they are for, with the first weight before the lifts', () => {
		const countdown = state({ mode: 'LIFT_COUNTDOWN', breakType: 'FIRST_SNATCH' });
		expect(countdown.lastName).toContain('M1');
		expect(countdown).toMatchObject({ weight: '84', attempt: 'Snatch #2', teamName: '' });
		expect(countdown.firstName).not.toBe('');
	});

	it('show the lift under review', () => {
		const review = state({
			mode: 'INTERRUPTION', fopState: 'BREAK', breakType: 'JURY', currentAthleteKey: 8,
			decisionState: { athleteKey: 7, review: 'deliberation', visible: false, refs: ['empty', 'empty', 'empty'], jury: [] }
		});
		expect(review).toMatchObject({ lastName: 'SMITH', firstName: 'Ann', reviewAttempt: 'Snatch #1', weight: '80', reviewMessage: 'Jury Deliberation' });
	});

	it('say that the session is done', () => {
		const done = Array(3).fill(lift('good', '80'));
		expect(state({ mode: 'SESSION_DONE' }, { athletes: [athlete(7, 'SMITH, Ann', { sattempts: done, cattempts: done })] }))
			.toMatchObject({ mode: 'SESSION_DONE', lastName: 'Session M1 done.', firstName: '' });
		expect(state({ mode: 'SESSION_DONE' }).firstName).toBe('Session Done');
	});
});
