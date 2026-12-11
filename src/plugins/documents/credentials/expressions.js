/**
 * Template expressions
 *
 * Cell text may contain expressions in ${...}, for example ${athlete.fixedName}
 * or ${t("Group")} ${athlete.group}. The expressions are JavaScript-like and are
 * evaluated by angular-expressions, which only sees the names given to it (the
 * person, competition, t, logo, img): no globals, no prototypes, no constructors.
 * Templates can therefore be uploaded without giving access to the server.
 *
 * Property access is lenient: a.b.c is undefined when a or b is missing.
 * Methods inherited by values (such as "text".toUpperCase()) are blocked by
 * angular-expressions; the filters of filters.js are used instead.
 */

import expressions from 'angular-expressions';
import { makeFilters } from './filters.js';

// locale -> { filters, compiled: expression -> function }
const byLocale = new Map();

function compile(expression, locale) {
	let entry = byLocale.get(locale);
	if (!entry) {
		entry = { filters: makeFilters(locale), compiled: new Map() };
		byLocale.set(locale, entry);
	}
	let fn = entry.compiled.get(expression);
	if (!fn) {
		fn = expressions.compile(expression, { filters: entry.filters });
		entry.compiled.set(expression, fn);
	}
	return fn;
}

/** Text shown for a value: null and undefined are empty, objects use their toString(). */
export function toText(value) {
	if (value === null || value === undefined) return '';
	return String(value);
}

/**
 * Split cell text into literal text and ${...} expressions.
 * Braces inside quoted strings do not end an expression.
 * @returns {Array<{text?: string, expression?: string}>}
 */
export function splitTemplate(text) {
	const parts = [];
	let pos = 0;
	while (pos < text.length) {
		const start = text.indexOf('${', pos);
		if (start < 0) break;
		let i = start + 2;
		let depth = 1;
		let quote = null;
		for (; i < text.length && depth > 0; i++) {
			const ch = text[i];
			if (quote) {
				if (ch === '\\') i++;
				else if (ch === quote) quote = null;
			} else if (ch === '"' || ch === "'") quote = ch;
			else if (ch === '{') depth++;
			else if (ch === '}') depth--;
		}
		if (depth > 0) break; // unterminated: kept as text
		if (start > pos) parts.push({ text: text.slice(pos, start) });
		parts.push({ expression: text.slice(start + 2, i - 1) });
		pos = i;
	}
	if (pos < text.length) parts.push({ text: text.slice(pos) });
	return parts;
}

/** True if the text contains at least one ${...} expression. */
export function hasExpression(text) {
	return typeof text === 'string' && text.includes('${');
}

/**
 * Evaluate the text of a cell.
 * @param {string} text - cell text
 * @param {object} variables - names visible to the expressions
 * @param {string} locale - Intl locale tag used by the filters, e.g. "fr-CA"
 * @returns {{text: string, values: Array, errors: string[]}} the text with the
 *   expressions replaced, the value of each expression, and the errors
 */
export function evaluateTemplate(text, variables, locale = 'en') {
	const values = [];
	const errors = [];
	const output = splitTemplate(text)
		.map((part) => {
			if (part.expression === undefined) return part.text;
			try {
				const value = compile(part.expression, locale)(variables);
				values.push(value);
				return toText(value);
			} catch (err) {
				errors.push(`\${${part.expression}}: ${String(err.message).split('\n')[0]}`);
				values.push(undefined);
				return '';
			}
		})
		.join('');
	return { text: output, values, errors };
}
