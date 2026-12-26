/**
 * Credentials - Server-side helpers
 *
 * One document with the badges of the selected sections (athletes, coaches,
 * officials). Each section has its Excel template and a filter. The template
 * layout is built once; cells containing ${...} expressions are evaluated for
 * each person.
 *
 * Everything here is for the extensions of this core: createHelpers gives each its own templates (see template-files.js).
 */

import { spawn } from 'child_process';
import { existsSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { competitionHub } from '$lib/server/competition-hub.js';
import { pluginsFolder, userPluginFolder } from '$lib/server/folders.js';
import { createPluginFolder, extensionFolderName, filesFolderOf, pluginZip, savePluginFile } from '$lib/server/plugin-files.js';
import { buildLayout } from './xlsx-layout.js';
import { extensionFiles, saveBackground, standardFiles } from './template-files.js';
import { copyEntries } from './extension-copy.js';
import { evaluateTemplate, hasExpression, splitTemplate } from './expressions.js';
import { buildCredentialContext, ImageValue } from './credential-data.js';
import { toDate, toLocaleTag } from './filters.js';

/** the extension of the build, with the standard templates */
const STANDARD_EXTENSION = 'credentials-default';
/** the end of the names of the others: a name is used by only one plugin, and a meet can have several */
const NAME_SUFFIX = 'credentials';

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

function getLayout(files, name) {
	const file = files.fileOf(name);
	if (!file) throw new Error('template not found');
	const { mtimeMs } = statSync(file);
	const cached = layoutCache.get(file);
	if (cached && cached.mtimeMs === mtimeMs) return cached.layout;
	const layout = buildLayout(readFileSync(file));
	layoutCache.set(file, { mtimeMs, layout });
	return layout;
}

/** Template file name from an option value, else the fallback, else the first template. */
function templateName(files, option, fallback) {
	const base = path.basename(String(option || ''));
	const name = /\.xlsx$/i.test(base) ? base : `${base}.xlsx`;
	const available = files.list();
	if (available.includes(name)) return name;
	return available.includes(fallback) ? fallback : available[0];
}

/** Choices of the three Template options. */
function templateChoices(files) {
	const choices = files.list().map((name) => ({ value: name, label: name }));
	return Object.fromEntries(TEMPLATE_OPTIONS.map((key) => [key, choices]));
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
 * @param {import('./template-files.js').TemplateFiles} files - the templates of the extension
 * @param {object} options - per section: print, template, filters (see SECTIONS);
 *   pageLayout, includeBackground, cutMarks, language, showGrid
 */
function getCredentials(files, options) {
	const language = options.language || options.lang || 'en';
	const common = {
		showGrid: isTrue(options.showGrid),
		cutMarks: isTrue(options.cutMarks),
		pageLayout: options.pageLayout
	};

	const database = competitionHub.getDatabaseState();
	if (!database?.competition) {
		return { status: 'no_data', message: 'No competition data available', ...common, layouts: [], badges: [] };
	}

	if (files.list().length === 0) {
		return { status: 'error', message: `There is no Excel template in ${files.folder}`, ...common, layouts: [], badges: [] };
	}

	const translations = competitionHub.getTranslations({ locale: language });
	const { lists, variables } = buildCredentialContext(database, translations, language);
	const locale = toLocaleTag(language);

	const layouts = [];
	const badges = [];
	const sections = [];
	const errors = new Set();
	for (const section of SECTIONS.filter((s) => isTrue(options[s.print]))) {
		const template = templateName(files, options[section.template], section.defaultTemplate);
		let layout;
		try {
			layout = getLayout(files, template);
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
		message: badges.length ? '' : 'No badges to print: select a section, or change the filters',
		...common,
		background: isFalse(options.includeBackground) ? null : backgroundAddress(files),
		layouts,
		sections,
		badges,
		errors: [...errors]
	};
}

/** The background of the cards as a data URL, or null when there is none. */
function backgroundAddress(files) {
	const background = files.background();
	return background && `data:${background.type};base64,${background.content.toString('base64')}`;
}

/** What the Background tab shows: the picture, and what can be done with it. */
function backgroundUploads(files) {
	const background = files.background();
	return {
		background: { url: backgroundAddress(files), status: background?.name || 'None', canDownload: Boolean(background), canUpload: Boolean(files.folder) }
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
 * - listChoices: names of the templates, for the Template options, and the
 *   sessions, teams and federations, for the checkbox list filters
 * - downloadTemplate: the selected template file
 * - listUploads, downloadUpload: the background picture, for the Background tab
 * - copyAsPlugin: a copy of the extension in the plugins folder, for the competition named meetName
 * - downloadAsPlugin: the same as a zip file, for another tracker
 * and for the extensions of the plugins folder, whose files can be changed:
 * - openTemplate: open the selected template in Excel (tracker running on this computer)
 * - uploadTemplate: save an uploaded template (fileName, fileContent in base64)
 * - uploadFile: use an uploaded picture as the background
 */
async function runAction({ name, directory, files }, action, options) {
	const selected = () => templateName(files, options[selectedTemplateOption(options)]);
	const competitionName = () => competitionHub.getDatabaseState()?.competition?.name;
	// the copy of the standard extension has a config.js of its own
	const configFile = files.folder ? path.join(directory, 'config.js') : null;

	if (['openTemplate', 'uploadTemplate', 'uploadFile'].includes(action) && !files.folder) {
		return { success: false, message: 'The standard templates cannot be changed. Use Copy as new plugin to have your own.' };
	}

	switch (action) {
		case 'listChoices':
			return { success: true, optionChoices: { ...templateChoices(files), ...filterChoices(options) } };

		case 'downloadTemplate': {
			const template = selected();
			const file = files.fileOf(template);
			if (!file) return { success: false, message: 'There is no template to download.' };
			return { success: true, binary: true, buffer: readFileSync(file).toString('base64'), contentType: XLSX_TYPE, filename: template };
		}

		case 'listUploads':
			return { success: true, uploads: backgroundUploads(files) };

		case 'downloadUpload': {
			const background = files.background();
			if (!background) return { success: false, message: 'There is no background to download.' };
			return { success: true, binary: true, buffer: background.content.toString('base64'), contentType: background.type, filename: background.name };
		}

		case 'uploadFile': {
			const result = saveBackground(files.folder, {
				fileName: String(options.fileName || ''), content: Buffer.from(String(options.fileContent || ''), 'base64'), overwrite: options.overwrite
			});
			return result.success ? { ...result, uploads: backgroundUploads(files) } : result;
		}

		case 'copyAsPlugin': {
			const meetName = String(options.meetName ?? '').trim() || competitionName();
			const folderName = extensionFolderName(meetName, NAME_SUFFIX);
			const folder = path.join(pluginsFolder(), folderName);
			if (existsSync(folder)) return { success: false, message: `There is already a plugin named ${folderName}. Please give another name.` };
			createPluginFolder(folder, copyEntries({ meetName, configFile, rename: true, files }));
			return { success: true, message: `The new credentials are on the home page. Their files are in ${folder}`, refreshData: true };
		}

		case 'downloadAsPlugin': {
			const folderName = files.folder ? name : extensionFolderName(competitionName(), NAME_SUFFIX);
			const zip = pluginZip(folderName, copyEntries({ meetName: competitionName(), configFile, files }));
			return { success: true, binary: true, buffer: zip.toString('base64'), contentType: 'application/zip', filename: `${folderName}.zip` };
		}

		case 'openTemplate': {
			if (process.env.DOCKER || process.env.FLY_APP_NAME) {
				return { success: false, message: 'Templates can only be opened when the tracker runs on this computer. Use Download instead.' };
			}
			const file = files.fileOf(selected());
			if (!file) return { success: false, message: 'There is no template to open.' };
			try {
				await openWithDefaultApplication(file);
			} catch (err) {
				return { success: false, message: `Could not open ${file}: ${err.message}` };
			}
			return { success: true, message: `Opened ${file}`, optionChoices: templateChoices(files) };
		}

		case 'uploadTemplate': {
			const fileName = String(options.fileName || '');
			const content = Buffer.from(String(options.fileContent || ''), 'base64');
			if (/\.xlsx$/i.test(fileName)) {
				try {
					buildLayout(content);
				} catch (err) {
					return { success: false, message: `${fileName} is not a usable template: ${err.message}` };
				}
			}
			const result = savePluginFile({ folder: files.folder, fileName, content, overwrite: options.overwrite, types: ['.xlsx'] });
			return result.success ? { success: true, message: result.message, optionChoices: templateChoices(files) } : result;
		}

		default:
			return { success: false, error: 'unknown_action', message: `Unknown action "${action}"` };
	}
}

/**
 * The helpers of one extension.
 * @param {Function|null} _calculateScore not used: for the team scoreboard
 * @param {{ name: string, directory?: string, userDirectory?: string }} extension the extension, as given by the registry
 */
export function createHelpers(_calculateScore, { name, userDirectory = userPluginFolder(name), directory = userDirectory }) {
	const files = name === STANDARD_EXTENSION ? standardFiles() : extensionFiles(filesFolderOf(userDirectory));
	return {
		getScoreboardData: (_fopName, options = {}) => getCredentials(files, options),
		handleAction: ({ action, options = {} }) => runAction({ name, directory, files }, action, options)
	};
}
