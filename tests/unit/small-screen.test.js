import { describe, expect, it } from 'vitest';
import { isSmallTouchScreen } from '../../src/lib/small-screen.js';

const on = (width, height, touch = true) => isSmallTouchScreen({
	screen: { width, height }, matchMedia: (query) => ({ matches: query === '(pointer: coarse)' && touch })
});

describe('a small touch screen', () => {
	it('is that of a phone, or of a tablet that is smaller than a laptop, whichever way it is held', () => {
		// a phone, a phone that unfolds, and iPads: mini, 10.2, Air 11 and Pro 11
		for (const [width, height] of [[390, 844], [626, 890], [744, 1133], [810, 1080], [820, 1180], [834, 1210]]) {
			expect([on(width, height), on(height, width)]).toEqual([true, true]);
		}
	});

	it('is not that of an iPad of 13 inches, nor a large touch screen', () => {
		for (const [width, height] of [[1024, 1366], [1032, 1376], [1920, 1080], [1366, 768]]) expect([on(width, height), on(height, width)]).toEqual([false, false]);
	});

	it('is not that of a computer or of a television, whatever its size', () => {
		for (const [width, height] of [[1440, 900], [1280, 720], [960, 540]]) expect(on(width, height, false)).toBe(false);
	});
});
