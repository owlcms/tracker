import { languageIn } from '../url-language.js';
import { lookOf, styleIn, withLook } from '../scoreboard-themes.js';
import { existingTheme, lookForAll, themeNamed, themeOptionOf } from './board-themes.js';

/**
 * Shared option-building logic for all endpoints.
 *
 * Applies config defaults (base then extension), then overrides with URL params.
 * Every endpoint that hands options to a plugin MUST use this function so that
 * the behavior is identical everywhere.
 *
 * @param {Object} params
 * @param {Object} params.scoreboard  - The registered scoreboard entry
 * @param {URL}    params.url         - The request URL (searchParams are read)
 * @param {Set}    [params.reservedKeys] - URL param keys to skip (e.g. 'type','fop','plugin','action')
 * @param {import('$lib/server/scoreboard-registry.js').ScoreboardRegistry} [params.registry]
 *        - registry instance, needed to look up base scoreboard for delegating extensions
 * @param {boolean} [params.forPage] - for a page: the theme and the style of a scoreboard are those to show. Otherwise, as to save them, they are empty
 *        when they are not pinned.
 * @param {string} [params.language] - for a page: the language of the scoreboards that have none, that of the person who looks
 * @param {boolean} [params.onSmallScreen] - see isSmallTouchScreen in small-screen.js
 * @returns {Object} Fully-resolved options object
 */
export function buildOptions({ scoreboard, url, reservedKeys = new Set(), registry = null, forPage = false, onSmallScreen = false, language: pageLanguage = 'en' }) {
	const options = {};
	const optionTypes = {};

	// 1. Apply defaults from BASE plugin config (if this is a delegating extension)
	if (registry) {
		const baseScoreboard = registry.getBaseScoreboard(scoreboard?.type);
		if (baseScoreboard?.config?.options && Array.isArray(baseScoreboard.config.options)) {
			for (const opt of baseScoreboard.config.options) {
				if (opt.key && opt.type) {
					optionTypes[opt.key] = opt.type;
				}
				if (opt.key && opt.default !== undefined) {
					options[opt.key] = opt.default;
				}
			}
		}
	}

	// 2. Apply defaults from current scoreboard config (overrides base if extension redefines)
	if (scoreboard?.config?.options && Array.isArray(scoreboard.config.options)) {
		for (const opt of scoreboard.config.options) {
			if (opt.key && opt.type) {
				optionTypes[opt.key] = opt.type;
			}
			if (opt.key && opt.default !== undefined) {
				options[opt.key] = opt.default;
			}
		}
	}

	// 2b. An option saved for one platform (perPlatform: true) takes the value saved for the platform asked for
	const fop = url.searchParams.get('fop');
	if (fop && Array.isArray(scoreboard?.config?.options)) {
		for (const opt of scoreboard.config.options) {
			if (opt.key && opt.perPlatform && opt.platforms && Object.prototype.hasOwnProperty.call(opt.platforms, fop)) {
				options[opt.key] = opt.platforms[fop];
			}
		}
	}

	// 3. Override with URL parameters (skip reserved keys)
	for (const [key, value] of url.searchParams.entries()) {
		if (reservedKeys.has(key)) continue;

		const declaredType = optionTypes[key];

		if (declaredType === 'boolean') {
			options[key] = value === 'true';
			continue;
		}

		if (declaredType === 'number') {
			options[key] = (!isNaN(value) && value !== '') ? parseFloat(value) : value;
			continue;
		}

		if (value === 'true') options[key] = true;
		else if (value === 'false') options[key] = false;
		else options[key] = value;
	}

	// 3b. The theme as it is named in the address. A plugin that has other themes of its own has other names.
	const themeKey = Array.isArray(scoreboard?.config?.options) ? themeOptionOf(scoreboard.config.options)?.key : null;
	if (themeKey && url.searchParams.has(themeKey) && !reservedKeys.has(themeKey)) options[themeKey] = themeNamed(options[themeKey]);

	// 4. The language of the address has two names, and the plugins read either one
	const language = languageIn(url.searchParams);
	if (language) {
		options.lang = language;
		options.language = language;
	}

	if (forPage && !options.language && scoreboard?.config?.options?.some?.((option) => option.key === 'language' && option.floating)) {
		options.language = pageLanguage;
		options.lang = pageLanguage;
	}

	// 5. The look of a scoreboard: see lookOf. A theme that was deleted is none.
	if (forPage && scoreboard?.config?.options?.some?.((option) => option.customThemes)) {
		const pinned = Object.fromEntries(scoreboard.config.options.map((option) => [option.key, option.default]));
		const parameters = Object.fromEntries(url.searchParams);
		return withLook(options, lookOf({
			asked: { theme: existingTheme(parameters.theme), style: styleIn(parameters) }, pinned: { theme: existingTheme(pinned.theme), style: pinned.style },
			forAll: lookForAll(), onSmallScreen
		}));
	}

	return options;
}
