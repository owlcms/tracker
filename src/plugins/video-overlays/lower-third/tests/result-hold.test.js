import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createResultHold } from '../result-hold.js';

describe('lower third result hold', () => {
	const millis = 8000;
	const pending = (card = 'decision') => ({ key: 'lift 1', final: false, card });
	const final = (card = 'decision') => ({ key: 'lift 1', final: true, card });
	let hold;
	let shown;

	beforeEach(() => {
		vi.useFakeTimers();
		hold = createResultHold();
		hold.subscribe((value) => { shown = value; });
	});

	afterEach(() => {
		hold.stop();
		vi.useRealTimers();
	});

	it('stays on the lift while the jury votes, then leaves the final call for its time', () => {
		hold.set({ current: 'next', result: pending(), millis });
		vi.advanceTimersByTime(60000);
		expect(shown).toEqual({ card: 'decision', held: true });
		hold.set({ current: 'next', result: pending('two votes'), millis });
		expect(shown.card).toBe('two votes');
		hold.set({ current: 'next', result: final('all votes'), millis });
		vi.advanceTimersByTime(7999);
		expect(shown.card).toBe('all votes');
		vi.advanceTimersByTime(1);
		expect(shown).toEqual({ card: 'next', held: false });
		// OWLCMS still sends the same result
		hold.set({ current: 'next', result: final('all votes'), millis });
		expect(shown).toEqual({ card: 'next', held: false });
	});

	it('keeps a final call that OWLCMS no longer sends, without restarting its time', () => {
		hold.set({ current: 'next', result: final(), millis });
		vi.advanceTimersByTime(3000);
		hold.set({ current: 'next', millis });
		vi.advanceTimersByTime(4999);
		expect(shown.card).toBe('decision');
		vi.advanceTimersByTime(1);
		expect(shown.card).toBe('next');
	});

	it('gives a final call 5 seconds when the next clock starts', () => {
		hold.set({ current: 'next', result: final(), millis });
		vi.advanceTimersByTime(1000);
		hold.set({ current: 'next', millis, clockRunning: true });
		vi.advanceTimersByTime(3999);
		expect(shown.held).toBe(true);
		vi.advanceTimersByTime(1);
		expect(shown.card).toBe('next');
	});

	it('waits for the jury until the result is no longer sent, whatever the clock says', () => {
		hold.set({ current: 'next', result: pending(), millis, clockRunning: true });
		vi.advanceTimersByTime(60000);
		expect(shown).toEqual({ card: 'decision', held: true });
		hold.set({ current: 'next', millis, clockRunning: true });
		expect(shown).toEqual({ card: 'next', held: false });
	});

	it('leaves at once for a review, then gives the verdict its own time', () => {
		hold.set({ current: 'next', result: pending(), millis });
		hold.set({ current: 'review', millis, release: true });
		expect(shown).toEqual({ card: 'review', held: false });
		hold.set({ current: 'next', result: { key: 'verdict', final: true, card: 'verdict' }, millis });
		vi.advanceTimersByTime(7999);
		expect(shown.card).toBe('verdict');
		vi.advanceTimersByTime(1);
		expect(shown.card).toBe('next');
	});
});
