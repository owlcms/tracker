import { describe, expect, it } from 'vitest';
import { isOptionVisible } from '../../src/lib/option-visibility.js';

describe('option visibility', () => {
	it('shows options without a condition', () => {
		expect(isOptionVisible({}, {})).toBe(true);
	});

	it('matches every specified option using exact values', () => {
		const option = { visibleWhen: { mode: 'advanced', enabled: true } };
		expect(isOptionVisible(option, { mode: 'advanced', enabled: true })).toBe(true);
		expect(isOptionVisible(option, { mode: 'basic', enabled: true })).toBe(false);
		expect(isOptionVisible(option, { mode: 'advanced', enabled: 'true' })).toBe(false);
		expect(isOptionVisible(option, { mode: 'advanced' })).toBe(false);
		expect(isOptionVisible(option, undefined)).toBe(false);
	});

	it('matches any of several values', () => {
		const option = { visibleWhen: { style: ['grid', 'public'] } };
		expect(['grid', 'public', 'responsive', undefined].map((style) => isOptionVisible(option, { style }))).toEqual([true, true, false, false]);
	});

	it('shows unconditional options and only the option matching the selected mode', () => {
		const options = [
			{ key: 'shared' },
			{ key: 'basicOnly', visibleWhen: { mode: 'basic' } },
			{ key: 'advancedOnly', visibleWhen: { mode: 'advanced' } }
		];
		expect(options.filter((option) => isOptionVisible(option, { mode: 'basic' })).map((option) => option.key))
			.toEqual(['shared', 'basicOnly']);
		expect(options.filter((option) => isOptionVisible(option, { mode: 'advanced' })).map((option) => option.key))
			.toEqual(['shared', 'advancedOnly']);
	});
});
