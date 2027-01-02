/**
 * The themes of the standard scoreboards: that of the tracker, which adapts to the size of the screen, and those of OWLCMS
 * with the same name. Each scoreboard comes with all of them, as instances: see docs/plugins/instances.md.
 * The theme is the look, and the address of the page is the place where it is: see placeOf.
 */

const OWLCMS_LABELS = { nogrid: 'No Grid', grid: 'Grid' };
const LABELS = { responsive: 'Mobile-Responsive', ...OWLCMS_LABELS };
export const OWLCMS_THEMES = Object.keys(OWLCMS_LABELS);

/** whether a theme is one of those that come from OWLCMS */
export const isOwlcmsTheme = (theme) => OWLCMS_THEMES.includes(theme);

/** whether a theme is for the boards of OWLCMS: those of OWLCMS, and those of the user. See server/board-themes.js */
export const isBoardTheme = (theme) => Boolean(theme) && theme !== 'responsive';

/** As in OWLCMS, video=true in the address of a page is for the video stream: what is behind the board is seen. */
export const isVideo = (options) => [true, 'true'].includes(options?.video);

/** As in OWLCMS, public=true is for the screens of the room, and video=true wins */
export const isPublic = (options) => [true, 'true'].includes(options?.public) && !isVideo(options);

/** The places where a scoreboard is, which are the folders of the style sheets in a theme: see server/board-themes.js */
export const PLACES = ['css', 'css-public', 'css-video'];

/** The place of a page with these options: the warmup area, unless its address has public=true or video=true. */
export const placeOf = (options) => (isVideo(options) ? 'css-video' : isPublic(options) ? 'css-public' : 'css');

/** whether a page with these options has a board of OWLCMS. The one that adapts to the screen is neither for the video stream nor for public=true. */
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

/** the same for a scoreboard that only has the themes of OWLCMS */
export const OWLCMS_THEME_OPTION = {
	key: 'theme', label: 'Theme', type: 'select',
	options: OWLCMS_THEMES, choiceLabels: OWLCMS_LABELS, default: 'nogrid', ...WITH_CUSTOM_THEMES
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

/** The sizes and the optional columns of the OWLCMS themes, for the config.js of a scoreboard: see server/owlcms-display-options.js */
export const DISPLAY_OPTIONS = displayOptions(Object.keys(COLUMN_LABELS));
export const START_LIST_DISPLAY_OPTIONS = displayOptions(START_LIST_COLUMNS);

/** An option that depends on the place, as in OWLCMS, unless the user chooses */
const asInOwlcms = (key) => ({
	key,
	type: 'select',
	options: ['auto', 'true', 'false'],
	choiceLabels: { auto: 'As set in OWLCMS', true: 'Yes', false: 'No' },
	default: 'auto'
});
/** in OWLCMS, the current attempt is only at the top in the warmup area, and a feature switch shows the decision section there */
const DEPENDING_ON_PLACE = ['showCurrentAttempt', 'showDecisionSection'].map(asInOwlcms);

const instance = (folder, theme, options) => ({ folder, name: LABELS[theme], options: [{ key: 'theme', default: theme, hidden: true }, ...options] });

/**
 * The instances of a scoreboard that only has the themes of OWLCMS. The first one has the address of the scoreboard.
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
export const themeInstances = (owlcmsOptions = []) => [instance('default', 'responsive', []), ...owlcmsInstances([...DEPENDING_ON_PLACE, ...owlcmsOptions])];
