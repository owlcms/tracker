import { describe, expect, it } from 'vitest';
import { lookInAddress, lookOf, styleIn, withLook } from '../../src/lib/scoreboard-themes.js';

const forAll = { theme: 'blue', style: 'public' };

describe('the look of a scoreboard', () => {
	it('is what the address asks for, then what is pinned, then what is selected for all', () => {
		const pinned = { theme: 'hall', style: 'grid' };
		expect(lookOf({ asked: { theme: 'owlcms', style: 'nogrid' }, pinned, forAll })).toEqual({ theme: 'owlcms', style: 'nogrid' });
		expect(lookOf({ asked: { theme: 'owlcms' }, pinned, forAll })).toEqual({ theme: 'owlcms', style: 'grid' });
		expect(lookOf({ pinned, forAll })).toEqual(pinned);
		expect(lookOf({ pinned: { theme: 'hall', style: '' }, forAll })).toEqual({ theme: 'hall', style: 'public' });
		expect(lookOf({ pinned: { theme: '', style: 'grid' }, forAll })).toEqual({ theme: 'blue', style: 'grid' });
		expect([lookOf({ forAll }), lookOf({})]).toEqual([forAll, { theme: 'owlcms', style: 'nogrid' }]);
	});

	it('adapts to a small screen, unless there is a theme or the address has a style', () => {
		const responsive = { theme: 'responsive', style: '' };
		const small = (look) => lookOf({ forAll, onSmallScreen: true, ...look });
		expect([small({}), small({ pinned: { style: 'grid' } })]).toEqual([responsive, responsive]);
		expect(small({ pinned: { theme: 'hall' } })).toEqual({ theme: 'hall', style: 'public' });
		expect(small({ asked: { style: 'transparent' } })).toEqual({ theme: 'blue', style: 'transparent' });
	});

	it('has the same address for the card and the page', () => {
		expect(lookInAddress(lookOf({ pinned: { theme: 'responsive' }, forAll }))).toEqual({ theme: 'mobile' });
		expect(lookInAddress(lookOf({ forAll }))).toEqual({ theme: 'blue', style: 'public' });
	});

	it('reads the styles of OWLCMS and their names', () => {
		expect([{ style: 'Grid' }, { video: 'true', public: 'true' }, { public: true }, { grid: 'true' }, { grid: 'false' }, { style: 'x' }, {}, undefined].map(styleIn)).toEqual(['grid', 'transparent', 'public', 'grid', '', '', '', '']);
		expect(withLook({ public: 'true', showRecords: true }, { theme: 'blue', style: 'grid' })).toEqual({ showRecords: true, theme: 'blue', style: 'grid', grid: 'true' });
	});
});
