/**
 * The look of the standard scoreboards: a theme, and a style. They are shared by all the scoreboards, and are selected for all of them on the home
 * page. The themes are that of the tracker, which adapts to the size of the screen, that of OWLCMS, and those of the user. A theme, other than the
 * one of the tracker, has the four styles of OWLCMS.
 *
 * An instance of a scoreboard has its own options, such as the columns. It can also have a theme and a style of its own, which are then pinned.
 * When they are empty, they are those that are selected for all: see lookOf, and docs/plugins/scoreboard-themes.md
 */

const OWLCMS_LABELS = { owlcms: 'OWLCMS' };
/** the theme of the tracker, which adapts to the size of the screen */
export const RESPONSIVE_THEME = 'responsive';
const LABELS = { [RESPONSIVE_THEME]: 'Mobile-Responsive', ...OWLCMS_LABELS };
export const OWLCMS_THEMES = Object.keys(OWLCMS_LABELS);

/** whether a theme is the one that comes from OWLCMS */
export const isOwlcmsTheme = (theme) => OWLCMS_THEMES.includes(theme);

/** whether a theme is for the boards of OWLCMS: that of OWLCMS, and those of the user. See server/board-themes.js */
export const isBoardTheme = (theme) => Boolean(theme) && theme !== RESPONSIVE_THEME;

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

/** The styles of OWLCMS, with their names there, and what each one is in the address of a page in OWLCMS. */
const STYLES = {
	nogrid: { label: 'No Grid', inOwlcms: {} },
	grid: { label: 'Grid', inOwlcms: { grid: 'true' } },
	public: { label: 'Public', inOwlcms: { public: 'true' } },
	transparent: { label: 'Transparent', inOwlcms: { video: 'true' } }
};
export const STYLE_NAMES = Object.keys(STYLES);
export const DEFAULT_STYLE = STYLE_NAMES[0];

/** The style that an address asks for: style=public, or public=true as in OWLCMS. '' when it asks for none. */
export function styleIn(parameters) {
	const named = String(parameters?.style ?? '').toLowerCase();
	if (STYLE_NAMES.includes(named)) return named;
	return isVideo(parameters) ? 'transparent' : isPublic(parameters) ? 'public' : isGrid(parameters) ? 'grid' : '';
}

/**
 * The theme and the style of a page. What its address asks for always wins, then what is pinned in its instance. Otherwise, the theme is the one that
 * adapts to the screen on a phone or a small tablet, and the two are those that are selected for all the scoreboards.
 * The theme that adapts to the screen has no styles: an address that asks for a style has a theme that has it.
 * @param {object} look
 * @param {{ theme?: string, style?: string }} [look.asked] in the address, empty for none
 * @param {{ theme?: string, style?: string }} [look.pinned] in the instance, empty for none
 * @param {{ theme?: string, style?: string }} [look.forAll] selected for all the scoreboards
 * @param {boolean} [look.onSmallScreen] see isSmallTouchScreen in small-screen.js
 * @returns {{ theme: string, style: string }} the style is '' for the theme that has none
 */
export function lookOf({ asked = {}, pinned = {}, forAll = {}, onSmallScreen = false }) {
	const own = asked.theme || pinned.theme;
	const theme = asked.style
		? [own, forAll.theme].find(isBoardTheme) || OWLCMS_THEMES[0]
		: own || (onSmallScreen ? RESPONSIVE_THEME : forAll.theme || OWLCMS_THEMES[0]);
	return { theme, style: isBoardTheme(theme) ? asked.style || pinned.style || forAll.style || DEFAULT_STYLE : '' };
}

/** The same look as the parameters of an address */
export const lookInAddress = ({ theme, style }) => ({ theme: theme === RESPONSIVE_THEME ? 'mobile' : theme, ...(style ? { style } : {}) });

/** The options of a page with this look. The boards find the style as OWLCMS does: see placeOf. */
export function withLook(options, { theme, style }) {
	const { video, public: forPublic, grid, ...others } = options;
	return { ...others, theme, style, ...STYLES[style]?.inOwlcms };
}

/** whether a page with these options has a board of OWLCMS. The one that adapts to the screen has no styles. */
export const hasOwlcmsBoard = (options) => isBoardTheme(options?.theme) || placeOf(options) !== 'css';

/** the user can add themes, which are then in the list: see server/board-themes.js */
const WITH_CUSTOM_THEMES = { customThemes: true };

/** the option that has the theme, for the config.js of a scoreboard. It is pinned when there is one. */
const THEME_OPTION = {
	key: 'theme',
	label: 'Theme',
	type: 'select',
	options: ['', ...Object.keys(LABELS)],
	choiceLabels: LABELS,
	...WITH_CUSTOM_THEMES,
	default: '',
	description: 'If this is empty, the theme is the one selected for all the scoreboards.'
};

// the theme that adapts to the screen has its own sizes and columns, and no styles. The themes of the user are added.
const WITH_OWLCMS_THEME = { theme: ['', ...OWLCMS_THEMES] };

const STYLE_OPTION = {
	key: 'style',
	label: 'Style',
	type: 'select',
	options: ['', ...STYLE_NAMES],
	choiceLabels: Object.fromEntries(Object.entries(STYLES).map(([style, { label }]) => [style, label])),
	default: '',
	visibleWhen: WITH_OWLCMS_THEME,
	description: 'If this is empty, the style is the one selected for all the scoreboards.'
};

/** the look that can be pinned in each instance, for the config.js of a scoreboard */
export const LOOK_OPTIONS = [THEME_OPTION, STYLE_OPTION];

/** the names to show, for the lists that are for all the scoreboards */
export const THEME_LABELS = LABELS;
export const STYLE_LABELS = STYLE_OPTION.choiceLabels;

/** The instance that a scoreboard comes with. Nothing is pinned in it. */
export const DEFAULT_INSTANCES = [{ folder: 'default', name: 'Default' }];

/** An option that depends on the style, as in OWLCMS, unless the user chooses. Mobile-Responsive shows it. */
const AS_IN_OWLCMS = {
	type: 'select',
	options: ['auto', 'true', 'false'],
	choiceLabels: { auto: 'As set in OWLCMS', true: 'Yes', false: 'No' },
	default: 'auto'
};

/** for a scoreboard about the current athlete. In OWLCMS, the current attempt is not at the top on the public and video displays. */
export const CURRENT_ATTEMPT_OPTION = {
	key: 'showCurrentAttempt',
	label: 'Show Current Attempt Info',
	...AS_IN_OWLCMS,
	description: 'Show the current athlete at the top'
};

/** the same. In OWLCMS, a feature switch shows the decision section on the displays that are not for the public. */
export const DECISION_SECTION_OPTION = {
	key: 'showDecisionSection',
	label: 'Show Decision Section',
	...AS_IN_OWLCMS,
	description: 'Show the referee decisions and the jury decision at the bottom'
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
