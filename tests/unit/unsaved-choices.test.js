import { describe, expect, it } from 'vitest';
import { isSent, keepsChoices, unsavedChoices } from '../../src/lib/plugin-instances.js';

const options = [
	{ key: 'columnBirth', type: 'select' }, { key: 'fontSize', type: 'number', optional: true }, { key: 'showLeaders', type: 'boolean' }, { key: 'secret', type: 'password' }
];

describe('what is chosen in a settings dialog and not saved', () => {
	it('is kept for the displays, and forgotten for the instances without platforms', () => {
		expect(keepsChoices({ type: 'rankings/public', instanceOf: 'rankings' })).toBe(true);
		expect(keepsChoices({ type: 'credentials/juniors', instanceOf: 'credentials', fopRequired: false })).toBe(false);
		expect(keepsChoices({ type: 'team-scoreboard' })).toBe(true);
	});

	it('is only what is different from what was saved, without the passwords', () => {
		const saved = { columnBirth: 'auto', fontSize: 1.2, showLeaders: true };
		expect(unsavedChoices(options, { ...saved, columnBirth: 'show', secret: 'typed' }, saved)).toEqual({ columnBirth: 'show' });
		expect(unsavedChoices(options, { ...saved, fontSize: null, showLeaders: false }, saved)).toEqual({ fontSize: null, showLeaders: false });
		expect(unsavedChoices(options)).toEqual({});
	});

	it('can be an optional number that was emptied', () => {
		expect([isSent(options[1], null), isSent(options[1], ''), isSent(options[1], undefined)]).toEqual([true, true, false]);
		expect([isSent({ type: 'number' }, null), isSent({ type: 'number' }, ''), isSent({ type: 'number' }, 2)]).toEqual([false, false, true]);
	});
});
