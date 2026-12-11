/**
 * Filters available in template expressions, in the document language:
 *   ${athlete.team | upper}                          CAN
 *   ${athlete.lastName | lower}                      doe
 *   ${athlete.group.competitionTime | date}          8/26/26   (date:"short", "medium", "long" or "full")
 *   ${athlete.group.competitionTime | time}          11:00 AM  (time:"short", "medium", "long" or "full")
 *   ${athlete.bodyWeight | number:2}                 88.40     (number of decimals is optional)
 * Missing values give empty text.
 */

const STYLES = ['short', 'medium', 'long', 'full'];

/** Date from an ISO string, a Date, or a Java LocalDateTime array [y, m, d, h, min, s]. */
export function toDate(value) {
	if (!value) return null;
	if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
	if (Array.isArray(value)) {
		const [year, month = 1, day = 1, hour = 0, minute = 0, second = 0] = value;
		return new Date(year, month - 1, day, hour, minute, second);
	}
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

/** Locale tag for Intl from an OWLCMS language code (fr_CA -> fr-CA). */
export function toLocaleTag(language) {
	return String(language || 'en').replace(/_/g, '-');
}

const empty = (value) => value === null || value === undefined || value === '';

/**
 * Filters for one document language.
 * @param {string} locale - Intl locale tag, e.g. "fr-CA"
 */
export function makeFilters(locale) {
	const style = (value) => (STYLES.includes(value) ? value : 'short');
	return {
		upper: (value) => (empty(value) ? '' : String(value).toLocaleUpperCase(locale)),
		lower: (value) => (empty(value) ? '' : String(value).toLocaleLowerCase(locale)),
		date: (value, dateStyle) => {
			const date = toDate(value);
			return date ? new Intl.DateTimeFormat(locale, { dateStyle: style(dateStyle) }).format(date) : '';
		},
		time: (value, timeStyle) => {
			const date = toDate(value);
			return date ? new Intl.DateTimeFormat(locale, { timeStyle: style(timeStyle) }).format(date) : '';
		},
		number: (value, decimals) => {
			if (empty(value) || Number.isNaN(Number(value))) return empty(value) ? '' : String(value);
			const digits = decimals === undefined ? undefined : Math.max(0, Math.min(10, Number(decimals) || 0));
			return new Intl.NumberFormat(locale, digits === undefined ? {} : { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(value));
		}
	};
}
