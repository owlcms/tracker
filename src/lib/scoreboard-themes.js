/**
 * The themes of the standard scoreboards: that of the tracker, which adapts to the size of the screen, and that of OWLCMS.
 * Each scoreboard comes with both, as instances: see docs/plugins/instances.md. The user can add others.
 * A theme, other than the one of the tracker, has the four styles of OWLCMS. The address of the page has the style: see placeOf.
 *
 * In the code that is for any plugin, such as the home page, a theme is an instance, and a style is a sub-instance.
 */

const OWLCMS_LABELS = { owlcms: 'OWLCMS' };
const LABELS = { responsive: 'Mobile-Responsive', ...OWLCMS_LABELS };
export const OWLCMS_THEMES = Object.keys(OWLCMS_LABELS);

/** whether a theme is the one that comes from OWLCMS */
export const isOwlcmsTheme = (theme) => OWLCMS_THEMES.includes(theme);

/** whether a theme is for the boards of OWLCMS: that of OWLCMS, and those of the user. See server/board-themes.js */
export const isBoardTheme = (theme) => Boolean(theme) && theme !== 'responsive';

/** As in OWLCMS, video=true in the address of a page is for the video stream: what is behind the board is seen. */
export const isVideo = (options) => [true, 'true'].includes(options?.video);

/** As in OWLCMS, public=true is for the screens of the room, and video=true wins */
export const isPublic = (options) => [true, 'true'].includes(options?.public) && !isVideo(options);

/** grid=true is for the scoreboard with lines, and the two others win. OWLCMS has it as a style for the warmup area. */
export const isGrid = (options) => [true, 'true'].includes(options?.grid) && !isPublic(options) && !isVideo(options);

/** The folders of the style sheets in a theme, one for each style: see server/board-themes.js */
export const PLACES = ['css', 'css-grid', 'css-public', 'css-video'];

/** The folder for a page with these options: No Grid, unless its address has grid=true, public=true or video=true. */
export const placeOf = (options) => (isVideo(options) ? 'css-video' : isPublic(options) ? 'css-public' : isGrid(options) ? 'css-grid' : 'css');

/** The styles of OWLCMS, with their names there, and what each one is in the address of a page. */
const STYLES = {
	nogrid: { label: 'No Grid', inAddress: {} },
	grid: { label: 'Grid', inAddress: { grid: 'true' } },
	public: { label: 'Public', inAddress: { public: 'true' } },
	transparent: { label: 'Transparent', inAddress: { video: 'true' } }
};
const ofStyles = (field) => Object.fromEntries(Object.entries(STYLES).map(([style, { [field]: value }]) => [style, value]));
export const STYLE_NAMES = Object.keys(STYLES);

/**
 * The styles, as the sub-instances of a scoreboard in its config.js. Its card on the home page has the choice, under the theme. It starts as
 * the style for all the scoreboards, or else as `default`. See docs/plugins/instances.md
 */
export const STYLE_SUB_INSTANCES = {
	key: 'style', label: 'Style', options: STYLE_NAMES, choiceLabels: ofStyles('label'), default: 'nogrid', inAddress: ofStyles('inAddress'),
	// not for the theme that adapts to the screen. The themes of the user are added.
	visibleWhen: { theme: OWLCMS_THEMES }
};

/** whether a page with these options has a board of OWLCMS. The one that adapts to the screen has no styles. */
export const hasOwlcmsBoard = (options) => isBoardTheme(options?.theme) || placeOf(options) !== 'css';

/** the user can add themes, which are then in the list, and have an instance of each scoreboard: see server/theme-instances.js */
const WITH_CUSTOM_THEMES = { customThemes: true };

/** the options that go with the themes, for the config.js of a scoreboard */
export const THEME_OPTIONS = [
	{
		key: 'theme',
		label: 'Theme',
		type: 'select',
		options: Object.keys(LABELS),
		choiceLabels: LABELS,
		...WITH_CUSTOM_THEMES,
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

/** the same for a scoreboard that does not have the one that adapts to the screen */
export const OWLCMS_THEME_OPTION = {
	key: 'theme', label: 'Theme', type: 'select',
	options: OWLCMS_THEMES, choiceLabels: OWLCMS_LABELS, default: 'owlcms', ...WITH_CUSTOM_THEMES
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

// the theme that adapts to the screen has its own sizes and columns
const WITH_OWLCMS_THEME = { theme: OWLCMS_THEMES };

const displayOptions = (columns) => [
	{
		key: 'fontSize',
		label: "Font Size ('em' units)",
		type: 'number',
		min: 0.1,
		step: 0.05,
		optional: true,
		visibleWhen: WITH_OWLCMS_THEME,
		description: 'If empty, the size is that of the theme. On a screen held upright, the theme can have its own size.'
	},
	{
		key: 'teamWidth',
		label: 'Team Column Width ("em" units)',
		type: 'number',
		min: 0.5,
		step: 0.5,
		optional: true,
		visibleWhen: WITH_OWLCMS_THEME,
		description: 'If empty, the width is that of the theme.'
	},
	{
		key: 'abbreviatedName',
		label: 'Abbreviated First Name',
		type: 'boolean',
		default: false,
		visibleWhen: WITH_OWLCMS_THEME,
		description: 'Use initials for the first names when the name is very long'
	},
	...columns.map((key) => ({
		key,
		label: COLUMN_LABELS[key],
		type: 'select',
		options: ['auto', 'show', 'hide'],
		choiceLabels: { auto: 'As in the theme', show: 'Show', hide: 'Hide' },
		default: 'auto',
		group: 'columns',
		visibleWhen: WITH_OWLCMS_THEME
	}))
];

/** The sizes and the optional columns of the boards of OWLCMS, for the config.js of a scoreboard: see server/owlcms-display-options.js */
export const DISPLAY_OPTIONS = displayOptions(Object.keys(COLUMN_LABELS));
export const START_LIST_DISPLAY_OPTIONS = displayOptions(START_LIST_COLUMNS);

/** An option that depends on the style, as in OWLCMS, unless the user chooses */
const asInOwlcms = (key) => ({
	key,
	type: 'select',
	options: ['auto', 'true', 'false'],
	choiceLabels: { auto: 'As set in OWLCMS', true: 'Yes', false: 'No' },
	default: 'auto'
});
/** in OWLCMS, the current attempt is not at the top on the public and video displays, and a feature switch shows the decision section on the others */
const DEPENDING_ON_STYLE = ['showCurrentAttempt', 'showDecisionSection'].map(asInOwlcms);

const instance = (folder, theme, options) => ({ folder, name: LABELS[theme], options: [{ key: 'theme', default: theme, hidden: true }, ...options] });

/**
 * The instances of a scoreboard that does not have the theme that adapts to the screen. The first one has the address of the scoreboard.
 * @param {object[]} [options] what is different in the options of the scoreboard
 */
export const owlcmsInstances = (options = []) => OWLCMS_THEMES.map((theme) => instance(theme, theme, options));

/** The same for one that had settings before it had themes: the first one keeps them. */
export const owlcmsInstancesWithSettings = () => owlcmsInstances().map((each, index) => (index === 0 ? { ...each, folder: 'default' } : each));

/**
 * The instances that a scoreboard comes with. The one that adapts to the screen is the first: it has the address and the
 * settings that the scoreboard had before there were themes. The others start as the same scoreboard does in OWLCMS.
 * @param {object[]} [owlcmsOptions] what else is different in OWLCMS for this scoreboard
 */
export const themeInstances = (owlcmsOptions = []) => [instance('default', 'responsive', []), ...owlcmsInstances([...DEPENDING_ON_STYLE, ...owlcmsOptions])];
