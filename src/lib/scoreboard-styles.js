/**
 * The styles of the standard scoreboards: that of the tracker, which adapts to the size of the screen, and those of OWLCMS
 * with the same name. Each scoreboard comes with the three, as instances: see docs/plugins/instances.md.
 */

const LABELS = { responsive: 'Mobile-Responsive', nogrid: 'No Grid', public: 'Public' };

/** whether a style is one of OWLCMS, drawn by its own board: see server/owlcms-board.js */
export const isOwlcmsStyle = (style) => style === 'nogrid' || style === 'public';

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
	options: ['nogrid', 'public'], choiceLabels: { nogrid: LABELS.nogrid, public: LABELS.public }, default: 'nogrid'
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

/** The instances of a scoreboard that only has the styles of OWLCMS. The first one has the address of the scoreboard. */
export const owlcmsInstances = ({ nogrid = [], public: forPublic = [] } = {}) => [instance('nogrid', 'nogrid', nogrid), instance('public', 'public', forPublic)];

/** The same for one that had settings before it had styles: the first one keeps them. */
export const owlcmsInstancesWithSettings = () => [instance('default', 'nogrid', []), instance('public', 'public', [])];

/**
 * The instances that a scoreboard comes with. The one that adapts to the screen is the first: it has the address and the
 * settings that the scoreboard had before there were styles. The others start as the same scoreboard does in OWLCMS.
 * @param {object[]} [owlcmsOptions] what else is different in OWLCMS for this scoreboard
 */
export function styleInstances(owlcmsOptions = []) {
	return [
		instance('default', 'responsive', []),
		...owlcmsInstances({ nogrid: [DECISIONS_AS_IN_OWLCMS, ...owlcmsOptions], public: [{ key: 'showCurrentAttempt', default: false }, ...owlcmsOptions] })
	];
}
