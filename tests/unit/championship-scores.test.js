import { describe, expect, it, vi } from 'vitest';
import { calculateQPoints, calculateSinclair, getQPointsAgeFactor } from '@owlcms/tracker-core/scoring';
import { championshipScore } from '../../src/lib/server/championship-scores.js';

const config = { sinclairYear: 2024, smhfOverrideSinclairYear: 2020, smhfAgeFactorYear: 2020 };
const athlete = (changes) => ({ gender: 'M', age: 25, bodyWeight: 72, bestSnatch: 100, bestCleanJerk: 130, total: 230, ...changes });
const score = (system, changes, more) => championshipScore(system, athlete(changes), { ...config, ...more });

describe('the scores of a championship', () => {
	it.each([
		// the values expected by AgeFactorsTest in OWLCMS
		['F', 40.55, 13, 100, 259.4], ['M', 115, 20, 100, 115.1], ['M', 110, 20, 100, 114.9], ['F', 50, 12, 112, 261.6]
	])('are those of OWLCMS for Q-Youth: %s %d kg, %d years', (gender, bodyWeight, age, total, expected) => {
		expect(score('AGEFACTORS', { gender, bodyWeight, age, total })).toBeCloseTo(expected, 0);
		expect(Math.abs(score('AGEFACTORS', { gender, bodyWeight, age, total }) - expected)).toBeLessThan(0.1);
	});

	it('are 1000 for a total equal to the world record of the age group, for Robi', () => {
		expect(score('ROBI', { total: 366 })).toBeCloseTo(1000);
		expect(score('ROBI', { age: 20, total: 340 })).toBeCloseTo(1000);
		expect(score('ROBI', { age: 17, total: 325 })).toBeCloseTo(1000);
		expect(score('ROBI', { total: 183 })).toBeCloseTo(100);
	});

	it('use the age for Q-Masters', () => {
		expect(score('QAGE', { age: 50 })).toBeCloseTo(calculateQPoints(230, 72, 'M') * getQPointsAgeFactor(50, 'M'));
		expect(score('QAGE', { age: 50 })).toBeGreaterThan(score('QPOINTS', { age: 50 }));
	});

	it('use the maximum weight of the category for the scores by category', () => {
		expect(score('CAT_SINCLAIR')).toBeCloseTo(calculateSinclair(230, 75, 'M', 2024));
		expect(score('CAT_QPOINTS')).toBeCloseTo(calculateQPoints(230, 75, 'M'));
		expect(score('CAT_QPOINTS', { bodyWeight: 130 })).toBeCloseTo(calculateQPoints(230, 150, 'M'));
		expect(score('CAT_QPOINTS', { gender: 'F', bodyWeight: 100 })).toBeCloseTo(calculateQPoints(230, 125, 'F'));

		// the senior categories of the competition are used if there are some
		const databaseState = { ageGroups: [{ code: 'SR', gender: 'M', categories: [{ maximumWeight: 999 }, { maximumWeight: 73 }] }] };
		expect(score('CAT_QPOINTS', {}, { databaseState })).toBeCloseTo(calculateQPoints(230, 73, 'M'));
	});

	it('are 0 without a total, unless the championship includes the athletes without a total', () => {
		const noTotal = { bestCleanJerk: 0, total: 0 };
		expect(score('BW_SINCLAIR', noTotal)).toBe(0);
		expect(score('BW_SINCLAIR', noTotal, { withoutTotal: true })).toBeCloseTo(calculateSinclair(100, 72, 'M', 2024));
		expect(score('ROBI', noTotal, { withoutTotal: true })).toBe(0);
	});

	it('are never the total for a system that is not known', () => {
		expect(score('SOMETHING_NEW')).toBe(0);
	});

	it('know all the systems that OWLCMS offers for the teams', () => {
		const systems = ['GAMX', 'GAMX_M', 'GAMX_U', 'GAMX_A', 'QPOINTS', 'QAGE', 'AGEFACTORS', 'BW_SINCLAIR', 'SMM', 'ROBI', 'CAT_GAMX', 'CAT_QPOINTS', 'CAT_SINCLAIR', 'GAMX_S', 'GAMX_C', 'GAMX_MS', 'GAMX_MC'];
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		// Q-Youth has no coefficient over 20 years
		for (const system of systems) expect(score(system, { age: system === 'AGEFACTORS' ? 15 : 40 })).not.toBe(230);
		expect(warn.mock.calls.flat().join()).not.toContain('Unknown scoring system');
		warn.mockRestore();
	});
});
