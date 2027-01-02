import { owlcmsPlatforms, scoreboardRegistry } from '$lib/server/scoreboard-registry.js';
import { competitionHub } from '$lib/server/competition-hub.js';
import { customThemes, isFromOlderSheets, themeOfCards, withCustomThemes } from '$lib/server/board-themes.js';
import { isFromThisComputer } from '$lib/server/open-file.js';
import { OWLCMS_THEME_OPTION, STYLE_SUB_INSTANCES } from '$lib/scoreboard-themes.js';
import { withUploadButton } from '$lib/plugin-upload.js';
import { activeChampionshipNames } from '$lib/server/championships.js';
import { isBuiltInTracker, loadLandingPageCategories } from '$lib/server/landing-page-categories.js';
import { translatedDialog, translatedText } from '$lib/server/plugin-texts.js';
import { languageIn } from '$lib/url-language.js';
import { LANGUAGE_COOKIE, cardTexts, homePageLanguage, homePageState, homeTexts, translatedSections } from '$lib/server/home-page-texts.js';
import { existsSync, readdirSync } from 'fs';
import { resolve } from 'path';
import versionInfo from '$lib/server/version.json';

/**
 * Landing page - discovers available scoreboards and FOPs
 */
export async function load({ url, cookies, request, getClientAddress }) {
	const language = homePageLanguage({
		requested: languageIn(url.searchParams),
		saved: cookies.get(LANGUAGE_COOKIE),
		acceptLanguage: request.headers.get('accept-language')
	});

	// Initialize registry if needed
	await scoreboardRegistry.initialize();
	await scoreboardRegistry.refreshDropins();

	// Get available scoreboards
	const allScoreboards = scoreboardRegistry.getAllScoreboards();
	const textsOf = (sb) => cardTexts(sb.type, sb.config, scoreboardRegistry.getStandardConfig(sb.pluginPath), language, sb.translations);
	const forCards = themeOfCards();
	const scoreboards = allScoreboards
		.filter(sb => !sb.isSubPage) // Exclude sub-pages (e.g., export pages)
		.map(sb => {
			// the sub-instances can also depend on the theme
			const own = sb.config.options || [];
			const withThemes = withCustomThemes(sb.config.subInstances ? [...own, sb.config.subInstances] : own);
			const config = translatedDialog({
				...sb.config,
				...(sb.config.subInstances ? { subInstances: withThemes.at(-1) } : {}),
				options: withThemes.slice(0, own.length).map((opt) => withUploadButton({
					...opt,
					options: Array.isArray(opt.options) ? [...opt.options] : opt.options
				}))
			}, language, sb.translations);
			const { options } = config;

			// an instance has the name given by the user, and the name of the plugin that it is for
			const card = sb.config.instanceOf && scoreboardRegistry.getScoreboard(sb.config.instanceOf);
			const texts = textsOf(card || sb);
			// one that comes with the plugin has a name to translate; that of a theme of the user is as typed
			const standardInstance = sb.config.standardInstance || null;
			const instanceName = standardInstance && !sb.config.ofTheme
				? translatedText(sb.config.instanceName, language, sb.translations)
				: sb.config.instanceName || null;

			return {
				type: sb.type,
				name: card ? `${instanceName} - ${texts.name}` : texts.name,
				description: texts.description,
				options,
				category: sb.config.category || 'standard',
				hasInstances: Boolean(sb.config.instances), // One card, with a choice of settings
				mainInstance: sb.config.standardInstances ? scoreboardRegistry.pageType(sb.type, forCards.theme) : null, // The one that the card starts with
				instanceOf: sb.config.instanceOf || null, // The type of the card that this instance is on
				instanceName,
				standardInstance, // 1, 2... for those that come with the plugin or with a theme: they are first, and cannot be deleted
				order: sb.config.order || 999,
				fopRequired: sb.config.fopRequired !== false, // Default to true if not specified
				standalone: sb.config.standalone || false, // Plugin works without OWLCMS data
				additionalDependencies: sb.config.additionalDependencies || [],
				config // Include full config for pages array access
			};
		});

	// Get available FOPs from competition data
	const availableFOPs = competitionHub.getAvailableFOPs();

	// Get competition info
	const databaseState = competitionHub.getDatabaseState();
	const competitionName = databaseState?.competition?.name || 'OWLCMS Competition';
		// Exposed generically so plugin options can reference any OWLCMS competition setting.
		const competitionSettings = databaseState?.competition || {};
	// Get available locales from loaded translations
	// Prefer hub locales; fall back to English so dropdown is never empty even if translations arrive late
	const hubLocales = competitionHub.getAvailableLocales();
	const availableLocales = (hubLocales.length > 0 ? hubLocales : ['en'])
		.filter((locale) => locale !== 'es_419');

	// Filter locales to BCP-47-ish strings to avoid RangeError in Intl.DisplayNames (allow _ as OWLCMS uses en_US theme)
	const sanitizedLocales = availableLocales.filter((loc) => typeof loc === 'string' && /^[A-Za-z0-9_-]+$/.test(loc));
	const displayLocales = sanitizedLocales.length > 0 ? sanitizedLocales : ['en'];

	// Build language display names, falling back to Intl.DisplayNames when Tracker.LocaleName is absent
	const languageNames = {};
	let displayNames = null;
	if (typeof Intl !== 'undefined' && Intl.DisplayNames) {
		try {
			displayNames = new Intl.DisplayNames(displayLocales, { type: 'language' });
		} catch (err) {
			// If Intl.DisplayNames rejects locales, skip and rely on translation/fallbacks
			displayNames = null;
		}
	}
	const localePattern = /^[A-Za-z0-9_-]+$/;
	for (const locale of availableLocales) {
		const translations = competitionHub.getTranslations({ locale });
		const translated = translations?.['Tracker.LocaleName'];
		let intlName = null;
		if (displayNames && localePattern.test(locale)) {
			try {
				intlName = displayNames.of(locale);
			} catch {
				// Invalid locale code for Intl, skip
			}
		}
		languageNames[locale] = translated || intlName || locale;
	}

	const byLanguageName = (a, b) => {
		if (a === 'ia') return 1;
		if (b === 'ia') return -1;
		return (languageNames[a] || a).localeCompare(languageNames[b] || b);
	};
	const landingPageCategories = translatedSections(loadLandingPageCategories(scoreboards), language);

	// Resolve all 'dynamic:*' option values server-side so the client receives
	// concrete arrays and doesn't need access to backend data or filesystem.
	for (const sb of scoreboards) {
		if (!sb.options) continue;
		const regEntry = allScoreboards.find(r => r.type === sb.type);
		for (const opt of sb.options) {
			if (typeof opt.options !== 'string' || !opt.options.startsWith('dynamic:')) continue;

			if (opt.options === 'dynamic:locales') {
				const defaultLang = opt.default || 'en';
				opt.options = [...availableLocales].sort((a, b) => {
					if (a === defaultLang) return -1;
					if (b === defaultLang) return 1;
					return byLanguageName(a, b);
				});
			} else if (opt.options === 'dynamic:championships') {
				opt.options = activeChampionshipNames(databaseState);
			} else if (opt.options === 'dynamic:templates') {
				// Scan the plugin's own templates/ directory
				const templates = [''];
				const pluginPath = regEntry?.pluginPath;
				if (pluginPath) {
					const templateDir = resolve('src/plugins', pluginPath, 'templates');
					if (existsSync(templateDir)) {
						try {
							for (const entry of readdirSync(templateDir, { withFileTypes: true })) {
								if (entry.isFile() && entry.name.endsWith('.json')) {
									templates.push(entry.name);
								}
							}
						} catch {
							// Non-fatal
						}
					}
				}
				opt.options = templates;
			}
		}
	}

	const choicesOf = ({ options, choiceLabels }) => options.map((value) => ({ value, label: translatedText(choiceLabels[value], language) }));
	// the themes that a new one can start from
	const themes = [
		...choicesOf(OWLCMS_THEME_OPTION),
		...customThemes().map((theme) => ({ value: theme, label: theme }))
	];

	return {
		scoreboards,
		themes,
		selectedTheme: forCards.theme,
		styles: choicesOf(STYLE_SUB_INSTANCES),
		selectedStyle: forCards.style,
		themeIsSelected: forCards.isSelected, // or else it is only what the cards start with
		themesToUpdate: customThemes().filter(isFromOlderSheets),
		canOpenFolders: isFromThisComputer({ request, getClientAddress }),
		dropinProblems: scoreboardRegistry.getDropinProblems(),
		landingPageCategories,
		fops: availableFOPs,
		owlcmsFops: owlcmsPlatforms(), // null until OWLCMS has sent its platforms
		competitionName,
			competitionSettings,
		hasData: availableFOPs.length > 0,
		...homePageState(),
		language,
		texts: homeTexts(language),
		// for the drop-down of the page: empty until OWLCMS has sent the translations
		pageLanguages: hubLocales.length > 0 ? availableLocales.filter((locale) => locale !== 'ia').sort(byLanguageName) : [],
		availableLocales,
		languageNames,
		builtIn: isBuiltInTracker(),
		versionInfo
	};
}
