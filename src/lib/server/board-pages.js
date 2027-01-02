/**
 * The addresses of the standard scoreboards, such as /start-list or /start-list/stream, for the plugins that show them.
 *
 * The registry of the scoreboards knows them. The drop-ins load their own copy of this file (see plugin-loader.js), so the
 * registry leaves its function where both can find it.
 */

const KEY = Symbol.for('owlcms.tracker.boardPages');

/** for the registry */
export function provideBoardPages(list) {
	globalThis[KEY] = list;
}

/** @returns {string[] | null} null when they are not known */
export const boardPages = () => globalThis[KEY]?.() ?? null;
