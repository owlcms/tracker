/**
 * Which card the lower third shows (browser). People watching wait for the result: the lift that was just judged stays
 * while the jury votes, without time limit, then the final call stays long enough to be read. The OWLCMS boards on the
 * platform go back to the current athlete sooner.
 */

import { writable } from 'svelte/store';

/** a final call stays at least this long, even when the next clock starts */
export const MINIMUM_FINAL_MILLIS = 5000;

/** @returns a store of {card, held}, held being true while a result is shown; call set() with each update */
export function createResultHold() {
	const { subscribe, set: setValue } = writable({ card: null, held: false });
	let result = null; // { key, card, finalSince }
	let doneKey = null;
	let timeout = null;

	/**
	 * @param {Object} update
	 * @param {Object|null} update.current - the card without a result
	 * @param {{key: string, final: boolean, card: Object}|null} update.result - a decision or verdict; final is false
	 *        while jury votes are missing: it stays for as long as it is sent (the hub ends it at the next clock start)
	 * @param {number} update.millis - how long a final call stays
	 * @param {boolean} update.clockRunning - the next lift has started
	 * @param {boolean} update.release - a review or an interruption replaces the result at once
	 */
	function set({ current = null, result: incoming = null, millis = 0, clockRunning = false, release = false }) {
		clearTimeout(timeout);
		if (release) {
			result = null;
		} else if (incoming && incoming.key !== doneKey) {
			if (result?.key !== incoming.key) result = { key: incoming.key, finalSince: null };
			result.card = incoming.card;
			if (incoming.final && result.finalSince === null) result.finalSince = Date.now();
		} else if (result && result.finalSince === null) {
			result = null;
		}

		if (result) {
			const stay = clockRunning ? Math.min(MINIMUM_FINAL_MILLIS, millis) : millis;
			const remaining = result.finalSince === null
				? Infinity
				: result.finalSince + stay - Date.now();
			if (remaining > 0) {
				setValue({ card: result.card, held: true });
				if (remaining !== Infinity) timeout = setTimeout(() => finish(current), remaining);
				return;
			}
		}
		finish(current);
	}

	function finish(current) {
		// OWLCMS can still be sending a result that was shown long enough
		if (result) doneKey = result.key;
		result = null;
		setValue({ card: current, held: false });
	}

	function stop() {
		clearTimeout(timeout);
	}

	return { subscribe, set, stop };
}
