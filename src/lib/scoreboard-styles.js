/**
 * The styles of the standard scoreboards: that of the tracker, which adapts to the size of the screen, and those of OWLCMS
 * with the same name. Each scoreboard comes with all of them, as instances: see docs/plugins/instances.md.
 */

const OWLCMS_LABELS = { nogrid: 'No Grid', grid: 'Grid', public: 'Public', transparent: 'Transparent' };
const LABELS = { responsive: 'Mobile-Responsive', ...OWLCMS_LABELS };
const OWLCMS_STYLES = Object.keys(OWLCMS_LABELS);

/** whether a style is one of OWLCMS, drawn by its own board: see server/owlcms-board.js */
export const isOwlcmsStyle = (style) => OWLCMS_STYLES.includes(style);

/** the options that go with the styles, for the config.js of a scoreboard */
export const STYLE_OPTIONS = [
	{
		key: 'style',
		label: 'Style',
		type: 'select',
		options: Object.keys(LABELS),
		choiceLabels: LABELS,
		default: 'responsive',
		description: 'Mobile-Responsive adapts to the size of the screen. The others are the same as the OWLCMS scoreboards.'
	},
	{
		key: 'showCurrentAttempt',
		label: 'Show Current Attempt Info',
		type: 'boolean',
		default: true,
		description: 'Show the current athlete at the top'
	}
];

/** the same for a scoreboard that only has the styles of OWLCMS */
export const OWLCMS_STYLE_OPTION = {
	key: 'style', label: 'Style', type: 'select',
	options: OWLCMS_STYLES, choiceLabels: OWLCMS_LABELS, default: 'nogrid'
};

const COLUMN_LABELS = {
	columnStart: 'Start Number',
	columnCategory: 'Category',
	columnBirth: 'Year of Birth',
	columnBodyWeight: 'Body Weight',
	columnCustom1: 'Additional Info 1',
	columnCustom2: 'Additional Info 2',
	columnBest: 'Best Lifts',
	columnLiftRanks: 'Lift Ranks',
	columnTotalRank: 'Total Rank',
	columnBestScore: 'Best Athlete Score',
	columnBestScoreRank: 'Best Athlete Rank'
};
const START_LIST_COLUMNS = ['columnStart', 'columnCategory', 'columnBirth', 'columnBodyWeight', 'columnCustom1', 'columnCustom2'];

// the style that adapts to the screen has its own sizes and columns
const WITH_OWLCMS_STYLE = { style: OWLCMS_STYLES };

const displayOptions = (columns) => [
	{
		key: 'fontSize',
		label: "Font Size ('em' units)",
		type: 'number',
		min: 0.1,
		step: 0.05,
		optional: true,
		visibleWhen: WITH_OWLCMS_STYLE,
		description: 'If empty, the size is that of the style. On a screen held upright, the style can have its own size.'
	},
	{
		key: 'teamWidth',
		label: 'Team Column Width ("em" units)',
		type: 'number',
		min: 0.5,
		step: 0.5,
		optional: true,
		visibleWhen: WITH_OWLCMS_STYLE,
		description: 'If empty, the width is that of the style.'
	},
	{
		key: 'abbreviatedName',
		label: 'Abbreviated First Name',
		type: 'boolean',
		default: false,
		visibleWhen: WITH_OWLCMS_STYLE,
		description: 'Use initials for the first names when the name is very long'
	},
	...columns.map((key) => ({
		key,
		label: COLUMN_LABELS[key],
		type: 'select',
		options: ['auto', 'show', 'hide'],
		choiceLabels: { auto: 'As in the style', show: 'Show', hide: 'Hide' },
		default: 'auto',
		group: 'columns',
		visibleWhen: WITH_OWLCMS_STYLE
	}))
];

/** The sizes and the optional columns of the OWLCMS styles, for the config.js of a scoreboard: see server/owlcms-display-options.js */
export const DISPLAY_OPTIONS = displayOptions(Object.keys(COLUMN_LABELS));
export const START_LIST_DISPLAY_OPTIONS = displayOptions(START_LIST_COLUMNS);

/** in OWLCMS, a feature switch shows the decision section on the warmup scoreboards */
const DECISIONS_AS_IN_OWLCMS = {
	key: 'showDecisionSection',
	type: 'select',
	options: ['auto', 'true', 'false'],
	choiceLabels: { auto: 'As set in OWLCMS', true: 'Yes', false: 'No' },
	default: 'auto'
};

const instance = (folder, style, options) => ({ folder, name: LABELS[style], options: [{ key: 'style', default: style, hidden: true }, ...options] });

/**
 * The instances of a scoreboard that only has the styles of OWLCMS. The first one has the address of the scoreboard.
 * @param {Record<string, object[]>} [options] for each style, what is different in the options of the scoreboard
 */
export const owlcmsInstances = (options = {}) => OWLCMS_STYLES.map((style) => instance(style, style, options[style] || []));

/** The same for one that had settings before it had styles: the first one keeps them. */
export const owlcmsInstancesWithSettings = () => owlcmsInstances().map((each, index) => (index === 0 ? { ...each, folder: 'default' } : each));

/**
 * The instances that a scoreboard comes with. The one that adapts to the screen is the first: it has the address and the
 * settings that the scoreboard had before there were styles. The others start as the same scoreboard does in OWLCMS.
 * @param {object[]} [owlcmsOptions] what else is different in OWLCMS for this scoreboard
 */
export function styleInstances(owlcmsOptions = []) {
	const warmup = [DECISIONS_AS_IN_OWLCMS, ...owlcmsOptions];
	return [
		instance('default', 'responsive', []),
		...owlcmsInstances({
			nogrid: warmup,
			grid: warmup,
			public: [{ key: 'showCurrentAttempt', default: false }, ...owlcmsOptions],
			// the board never shows it on video
			transparent: [{ key: 'showCurrentAttempt', default: false, hidden: true }, ...owlcmsOptions]
		})
	];
}
