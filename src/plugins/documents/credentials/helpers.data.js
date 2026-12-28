/**
 * Credentials - Server-side helpers
 *
 * One document with the badges of the selected sections (athletes, coaches,
 * officials). Each section has its Excel template and a filter. The template
 * layout is built once; cells containing ${...} expressions are evaluated for
 * each person.
 *
 * Each competition has its own templates, in the files of its instance. The instance is passed to all the functions that need
 * it (see template-files.js).
 */

import { spawn } from 'child_process';
import { readFileSync, statSync } from 'fs';
import path from 'path';
import { competitionHub } from '$lib/server/competition-hub.js';
import { waitingMessage } from '$lib/server/home-page-texts.js';
import { translatedText } from '$lib/server/plugin-texts.js';
import { messageText } from '$lib/message-texts.js';
import { savePluginFile } from '$lib/server/plugin-files.js';
import { BACKGROUND_TYPES, backgroundOf, listTemplates, templateFile } from './template-files.js';
import { buildLayout } from './xlsx-layout.js';
import { evaluateTemplate, hasExpression, splitTemplate } from './expressions.js';
import { buildCredentialContext, ImageValue } from './credential-data.js';
import { toDate, toLocaleTag } from './filters.js';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Sections in document order, with their options (see config.js); the template's
// jx:each var, if present, overrides the variable name
const SECTIONS = [
	{
		list: 'athletes',
		variable: 'athlete',
		print: 'printAthletes',
		template: 'athletesTemplate',
		defaultTemplate: 'Athletes_A4.xlsx',
		filters: {
			athletesName: personNameValues,
			athletesTeam: { value: (p) => p.team },
			athletesSession: { value: (p) => p.group?.name }
		}
	},
	{
		list: 'coaches',
		variable: 'coach',
		print: 'printCoaches',
		template: 'coachesTemplate',
		defaultTemplate: 'Coaches_A4.xlsx',
		filters: {
			coachesName: personNameValues,
			coachesTeam: { value: (p) => p.team }
		}
	},
	{
		list: 'tos',
		variable: 'to',
		print: 'printOfficials',
		template: 'officialsTemplate',
		defaultTemplate: 'TOs_A4.xlsx',
		filters: {
			officialsName: personNameValues,
			officialsFederation: { value: (p) => p.federation }
		}
	}
];

const TEMPLATE_OPTIONS = SECTIONS.map((section) => section.template);

// template file -> { mtimeMs, layout }
const layoutCache = new Map();

function getLayout(instance, name) {
	const file = templateFile(instance, name);
	if (!file) throw new Error('template not found');
	const { mtimeMs } = statSync(file);
	const cached = layoutCache.get(file);
	if (cached && cached.mtimeMs === mtimeMs) return cached.layout;
	const layout = buildLayout(readFileSync(file));
	layoutCache.set(file, { mtimeMs, layout });
	return layout;
}

/** Template file name from an option value, else the fallback, else the first template. */
function templateName(instance, option, fallback) {
	const base = path.basename(String(option || ''));
	const name = /\.xlsx$/i.test(base) ? base : `${base}.xlsx`;
	const available = listTemplates(instance);
	if (available.includes(name)) return name;
	return available.includes(fallback) ? fallback : available[0];
}

/**
 * Choices of the checkbox list filters, from the people of each section:
 * sessions in start order, teams and federations in alphabetical order.
 */
function filterChoices(options) {
	const database = competitionHub.getDatabaseState();
	if (!database?.competition) return {};
	const language = options.language || 'en';
	const { lists } = buildCredentialContext(database, competitionHub.getTranslations({ locale: language }), language);
	const distinct = (people, value) => [...new Set(people.map(value).filter((item) => item !== null && item !== undefined && item !== ''))];
	const alphabetical = (values) => values.sort((a, b) => String(a).localeCompare(String(b))).map((value) => ({ value, label: value }));

	const start = (session) => toDate(session?.competitionTime)?.getTime() ?? Number.MAX_SAFE_INTEGER;
	const sessions = new Map(lists.athletes.filter((p) => p.group?.name).map((p) => [p.group.name, p.group]));
	const sessionChoices = [...sessions.values()]
		.sort((a, b) => start(a) - start(b) || a.name.localeCompare(b.name))
		.map((session) => ({
			value: session.name,
			label: session.description && session.description !== session.name ? `${session.name} — ${session.description}` : session.name
		}));

	return {
		athletesTeam: alphabetical(distinct(lists.athletes, (p) => p.team)),
		athletesSession: sessionChoices,
		coachesTeam: alphabetical(distinct(lists.coaches, (p) => p.team)),
		officialsFederation: alphabetical(distinct(lists.tos, (p) => p.federation))
	};
}

const isTrue = (value) => value === true || value === 'true';
// for the options that are on when they are not given
const isFalse = (value) => value === false || value === 'false';

function normalize(text) {
	return String(text ?? '')
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.trim();
}

function personNameValues(person) {
	return [person.firstName, person.lastName, person.fullName, person.fixedName];
}

/**
 * Filter of a section: each filled filter option must match.
 * - text filters (functions returning the searched values): the text is contained
 *   in one of the values (case and accents ignored)
 * - checkbox list filters ({ value }): the value is one of the checked ones
 *   (the option is a comma-separated list)
 */
function sectionFilter(section, options) {
	const tests = Object.entries(section.filters)
		.map(([key, filter]) => {
			if (typeof filter === 'function') {
				const text = normalize(options[key]);
				return text && ((person) => filter(person).some((value) => value !== null && value !== undefined && normalize(value).includes(text)));
			}
			const checked = new Set(String(options[key] ?? '').split(',').filter((item) => item !== ''));
			return checked.size > 0 && ((person) => checked.has(String(filter.value(person) ?? '')));
		})
		.filter(Boolean);
	return (person) => tests.every((test) => test(person));
}

/**
 * Evaluate the expression cells of the layout for one person.
 * A cell holding a single expression whose value is an image (person.picture,
 * person.flag, logo()) is a picture cell: it shows the image, or nothing if not found.
 * @returns {{values: object, errors: string[]}} values: range -> { text, image, isPicture }
 */
function fillBadge(blocks, variables, locale) {
	const values = {};
	const errors = [];
	for (const block of blocks) {
		const result = evaluateTemplate(block.text, variables, locale);
		errors.push(...result.errors.map((error) => `${block.range} ${error}`));
		const single = splitTemplate(block.text).length === 1 && result.values[0] instanceof ImageValue;
		values[block.range] = single
			? { text: '', image: result.values[0].url, isPicture: true }
			: { text: result.text, image: null, isPicture: false };
	}
	return { values, errors };
}

/**
 * @param {import('$lib/server/plugin-instances.js').Instance} instance - the competition, which has the templates
 * @param {object} options - per section: print, template, filters (see SECTIONS);
 *   pageLayout, includeBackground, cutMarks, language, showGrid
 */
function getCredentials(instance, options) {
	const language = options.language || options.lang || 'en';
	const common = {
		showGrid: isTrue(options.showGrid),
		cutMarks: isTrue(options.cutMarks),
		pageLayout: options.pageLayout
	};

	const database = competitionHub.getDatabaseState();
	if (!database?.competition) {
		return { status: 'no_data', message: waitingMessage(language), ...common, layouts: [], badges: [] };
	}

	if (listTemplates(instance).length === 0) {
		return { status: 'error', message: translatedText(messageText('NoTemplate', instance.filesFolder), language), ...common, layouts: [], badges: [] };
	}

	const translations = competitionHub.getTranslations({ locale: language });
	const { lists, variables } = buildCredentialContext(database, translations, language);
	const locale = toLocaleTag(language);

	const layouts = [];
	const badges = [];
	const sections = [];
	const errors = new Set();
	for (const section of SECTIONS.filter((s) => isTrue(options[s.print]))) {
		const template = templateName(instance, options[section.template], section.defaultTemplate);
		let layout;
		try {
			layout = getLayout(instance, template);
		} catch (err) {
			console.error(`[Credentials] Cannot build layout for ${template}:`, err);
			errors.add(`${template}: ${err.message}`);
			continue;
		}
		const layoutIndex = layouts.push(layout) - 1;
		const variableName = layout.each?.var || section.variable;
		const expressionBlocks = layout.blocks.filter((block) => hasExpression(block.text));
		const people = (lists[section.list] || []).filter(sectionFilter(section, options));

		for (const [index, person] of people.entries()) {
			const filled = fillBadge(expressionBlocks, { ...variables, [variableName]: person }, locale);
			filled.errors.forEach((error) => errors.add(`${template} ${error}`));
			badges.push({ key: `${section.list}-${person.key ?? person.id ?? index}`, layout: layoutIndex, values: filled.values });
		}
		sections.push({ list: section.list, template, selected: people.length });
	}

	return {
		status: 'ready',
		message: badges.length ? '' : translatedText(messageText('NoBadges'), language),
		...common,
		background: isFalse(options.includeBackground) ? null : backgroundAddress(instance),
		layouts,
		sections,
		badges,
		errors: [...errors]
	};
}

/** The background of the cards as a data URL, or null when there is none. */
function backgroundAddress(instance) {
	const background = backgroundOf(instance);
	return background && `data:${background.type};base64,${background.content.toString('base64')}`;
}

/** What the Background tab shows: the picture, and what can be done with it. */
function backgroundUploads(instance) {
	const background = backgroundOf(instance);
	return {
		background: { url: backgroundAddress(instance), status: background?.name || 'None', canDownload: Boolean(background), canUpload: true }
	};
}

/** Open a file with the default application of the computer running the tracker. */
function openWithDefaultApplication(file) {
	const [command, args] =
		process.platform === 'darwin'
			? ['open', [file]]
			: process.platform === 'win32'
				? ['cmd', ['/c', 'start', '', file]]
				: ['xdg-open', [file]];
	return new Promise((resolve, reject) => {
		const child = spawn(command, args, { detached: true, stdio: 'ignore' });
		child.once('error', reject);
		child.once('spawn', () => {
			child.unref();
			resolve();
		});
	});
}

/** Key of the Template option the action applies to (athletes by default). */
function selectedTemplateOption(options) {
	return TEMPLATE_OPTIONS.includes(options.templateOption) ? options.templateOption : TEMPLATE_OPTIONS[0];
}

/**
 * Actions, from the buttons of the options dialog. The buttons of a tab
 * send templateOption, the key of the Template option of their tab.
 * The names of the templates, and their uploads, are handled by Tracker.
 * - listChoices: sessions, teams and federations, for the checkbox list filters
 * - downloadTemplate: the selected template file
 * - listUploads, downloadUpload: the background picture, for the Background tab
 * - openTemplate: open the selected template in Excel (tracker running on this computer)
 * - uploadFile: use an uploaded picture as the background
 */
export async function handleAction({ action, options = {}, instance }) {
	const selected = () => templateName(instance, options[selectedTemplateOption(options)]);

	switch (action) {
		case 'listChoices':
			return { success: true, optionChoices: filterChoices(options) };

		case 'downloadTemplate': {
			const template = selected();
			const file = templateFile(instance, template);
			if (!file) return { success: false, message: messageText('NoTemplateToDownload') };
			return { success: true, binary: true, buffer: readFileSync(file).toString('base64'), contentType: XLSX_TYPE, filename: template };
		}

		case 'listUploads':
			return { success: true, uploads: backgroundUploads(instance) };

		case 'downloadUpload': {
			const background = backgroundOf(instance);
			if (!background) return { success: false, message: messageText('NoBackground') };
			return { success: true, binary: true, buffer: background.content.toString('base64'), contentType: background.type, filename: background.name };
		}

		case 'uploadFile': {
			const { fileName, fileContent, overwrite } = options;
			const result = savePluginFile({
				instance, fileName, content: Buffer.from(String(fileContent || ''), 'base64'), overwrite,
				accept: Object.keys(BACKGROUND_TYPES).join(','), saveAs: 'background'
			});
			return result.success ? { ...result, message: messageText('BackgroundUsed', fileName), uploads: backgroundUploads(instance) } : result;
		}

		case 'openTemplate': {
			if (process.env.DOCKER || process.env.FLY_APP_NAME) {
				return { success: false, message: messageText('OpenElsewhere') };
			}
			const file = templateFile(instance, selected());
			if (!file) return { success: false, message: messageText('NoTemplateToOpen') };
			try {
				await openWithDefaultApplication(file);
			} catch (err) {
				return { success: false, message: messageText('NotOpened', file, err.message) };
			}
			return { success: true, message: messageText('Opened', file) };
		}

		default:
			return { success: false, error: 'unknown_action', message: `Unknown action "${action}"` };
	}
}

/** Why an uploaded template cannot be used, if so. Called by Tracker before it saves the file. */
export function checkUpload({ fileName, content }) {
	try {
		buildLayout(content);
		return null;
	} catch (error) {
		return messageText('BadTemplate', fileName, error.message);
	}
}

export function getScoreboardData(_fopName, options = {}, { instance }) {
	return getCredentials(instance, options);
}
