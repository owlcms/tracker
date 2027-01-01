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
