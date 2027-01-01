/**
 * The settings of the boards of OWLCMS for the sizes, the optional columns and the long names. The components and the theme
 * sheets of OWLCMS are not changed: they have variables for the sizes, and the columns are rules that the page adds after the
 * style sheets of the board. So these settings also work with the style sheets of a copy.
 */

/**
 * For each column, its classes (the header and the cells can be different), its variable, and its width when it is shown.
 * Those with a `property` are shown by the component, which has the rules for them: BaseResults in OWLCMS.
 */
const COLUMNS = {
	columnStart: { classes: ['start', 'groupCol'], variable: 'start', width: 'min-content' },
	columnCategory: { classes: ['category'], variable: 'category', width: 'minmax(12ch, max-content)' },
	columnBirth: { classes: ['yob'], variable: 'birth', width: 'minmax(6ch, max-content)' },
	columnBodyWeight: { classes: ['bodyWeight'], variable: 'bodyWeight', property: 'showBodyWeight' },
	columnCustom1: { classes: ['custom1'], variable: 'custom1', width: 'max-content' },
	columnCustom2: { classes: ['custom2'], variable: 'custom2', width: 'max-content' },
	columnBest: { classes: ['best'], variable: 'best', width: 'var(--liftResultWidth)' },
	columnLiftRanks: { classes: ['rank'], variable: 'rank', property: 'showLiftRanks' },
	columnTotalRank: { classes: ['totalRank'], variable: 'totalRank', width: 'var(--liftResultWidth)' },
	columnBestScore: { classes: ['sinclair'], variable: 'sinclair', property: 'showSinclair' },
	columnBestScoreRank: { classes: ['sinclairRank'], variable: 'sinclairRank', property: 'showSinclairRank' }
};

const TABLE = ':host table.results';
const NO_SPACE = 'min-width: 0 !important; max-width: 0 !important; margin: 0 !important; padding: 0 !important; border: none !important; overflow: hidden !important;';

/** the cells of a column. The variable of the visibility is set on every element by the style sheets, so the cells need their own rule. */
const cells = (classes) => classes.flatMap((name) => [`${TABLE} tr th.${name}`, `${TABLE} tr td.${name}`]).join(', ');

const hide = ({ classes, variable }) => `${TABLE} { --${variable}Width: 0px !important; }\n${cells(classes)} { visibility: hidden !important; ${NO_SPACE} }`;

// on a screen held upright, the style sheets choose the columns that there is room for
const show = ({ classes, variable, width }) => `@media (orientation: landscape) {\n${TABLE} { --${variable}Width: ${width} !important; }\n${cells(classes)} { visibility: visible !important; }\n}`;

/** The rules for the columns that are shown or hidden whatever the style sheets say. '' when there is none. */
export function columnRules(options = {}) {
	return Object.entries(COLUMNS).map(([key, column]) => {
		if (options[key] === 'hide') return hide(column);
		return options[key] === 'show' && !column.property ? show(column) : '';
	}).filter(Boolean).join('\n');
}

/** The properties of the component for the columns that it shows itself: only those that are chosen. */
export function columnProperties(options = {}) {
	return Object.fromEntries(Object.entries(COLUMNS).filter(([key, { property }]) => property && ['show', 'hide'].includes(options[key]))
		.map(([key, { property }]) => [property, options[key] === 'show']));
}

/** A size in em, or null: an empty field is the size of the theme. In an address, the size can have the name that OWLCMS gives it. */
const size = (...values) => values.map(Number).find((value) => Number.isFinite(value) && value > 0) ?? null;

/**
 * The sizes that are chosen, or else those of the theme.
 * @param {{ sizeOverride: string, twOverride: string }} theme
 */
export function sizes({ sizeOverride, twOverride }, options = {}) {
	const fontSize = size(options.em, options.fontSize);
	const teamWidth = size(options.tw, options.teamWidth);
	return {
		sizeOverride: fontSize ? ` --tableFontSize:${fontSize}em;` : sizeOverride,
		twOverride: teamWidth ? `--clubWidth:${teamWidth}em;` : twOverride
	};
}

// BaseResults.ABBREVIATED_NAME_MIN_LENGTH
const LONG_NAME = 45;

/**
 * The name of an athlete, with the initials of the first names if it is long: BaseResults.getScoreboardDisplayName and
 * Athlete.getDisplayAbbreviatedName.
 * @param {object} athlete
 * @param {boolean} abbreviated the setting
 * @param {(key: string, ...values: string[]) => string} translate
 */
export function displayName(athlete, abbreviated, translate) {
	const fullName = athlete.fullName ?? '';
	const lastName = String(athlete.preferredLastName || athlete.lastName || '').trim().toUpperCase();
	const firstName = String(athlete.preferredFirstName || athlete.firstName || '').trim();
	if (!abbreviated || fullName.length < LONG_NAME || !lastName || !firstName) return fullName;
	const initials = firstName.split('-').map((part) => part.split(/[ .]+/).map((word) => (word ? `${[...word][0]}.` : '')).filter(Boolean).join(' ')).join('-');
	return translate('AbbreviatedNameFormat', lastName, initials);
}
