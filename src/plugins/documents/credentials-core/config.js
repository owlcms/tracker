/**
 * Credentials Core: the code, the options and the page of the credentials, used through its extensions: credentials-default, with
 * the standard templates, and those of the meets, in the plugins folder, with their own.
 */

// One tab per kind of badge; template buttons act on the template of their tab
const SECTIONS = [
	{
		group: 'athletes',
		label: 'Athletes',
		print: 'printAthletes',
		template: 'athletesTemplate',
		defaultTemplate: 'Athletes_A4.xlsx',
		printByDefault: true,
		filters: [
			{ key: 'athletesName', label: 'Name' },
			{ key: 'athletesTeam', label: 'Team', choices: true },
			{ key: 'athletesSession', label: 'Session', choices: true }
		]
	},
	{
		group: 'coaches',
		label: 'Coaches',
		print: 'printCoaches',
		template: 'coachesTemplate',
		defaultTemplate: 'Coaches_A4.xlsx',
		printByDefault: false,
		filters: [
			{ key: 'coachesName', label: 'Name' },
			{ key: 'coachesTeam', label: 'Team', choices: true }
		]
	},
	{
		group: 'officials',
		label: 'Officials',
		print: 'printOfficials',
		template: 'officialsTemplate',
		defaultTemplate: 'TOs_A4.xlsx',
		printByDefault: false,
		filters: [
			{ key: 'officialsName', label: 'Name' },
			{ key: 'officialsFederation', label: 'Federation', choices: true }
		]
	}
];

/** Buttons on the Template row, acting on the template selected in that row. */
function templateActions(section) {
	const params = { templateOption: section.template };
	return [
		{
			action: 'downloadTemplate',
			label: 'Download',
			title: 'Download the selected template',
			params,
			download: true
		},
		{
			action: 'openTemplate',
			label: 'Open',
			title: 'Open the selected template in Excel (only when the tracker runs on this computer)',
			params
		},
		{
			action: 'uploadTemplate',
			label: 'Upload',
			title: 'Upload an Excel template, to add it or to replace the one with the same name',
			params,
			upload: true,
			confirmOverwrite: true,
			accept: '.xlsx'
		}
	];
}

function sectionOptions(section) {
	const tab = { group: section.group, groupLabel: section.label };
	return [
		{
			key: section.print,
			label: `Print ${section.label} Badges`,
			type: 'boolean',
			default: section.printByDefault,
			...tab,
			description: `Include the ${section.label.toLowerCase()} in the document`
		},
		{
			key: section.template,
			label: 'Template',
			type: 'select',
			options: ['Athletes_A4.xlsx', 'Coaches_A4.xlsx', 'TOs_A4.xlsx'],
			default: section.defaultTemplate,
			refreshAction: 'listChoices',
			refreshButton: false,
			actions: templateActions(section),
			...tab,
			description: 'Excel template for these badges. To change the standard templates, use Copy as new plugin.'
		},
		// filters at the bottom of the tab; all the filled ones must match.
		// Filters with choices are checkbox lists filled from the competition data.
		...section.filters.map((filter) =>
			filter.choices
				? {
						key: filter.key,
						label: `${filter.label} Filter`,
						type: 'multiselect',
						options: [],
						default: '',
						refreshAction: 'listChoices',
						...tab
					}
				: {
						key: filter.key,
						label: `${filter.label} Filter`,
						type: 'text',
						default: '',
						...tab,
						description: `Only the ${section.label.toLowerCase()} whose ${filter.label.toLowerCase()} contains this text (case and accents ignored). Empty for no restriction.`
					}
		)
	];
}

export default {
	// Display name
	name: 'Credentials Core',

	// Description for AI assistants
	description: 'The accreditation badges, used through its extensions: the default one, and one per meet',

	// no card and no page of its own: the extensions inherit everything below
	hidden: true,

	// Category for grouping in the UI
	category: 'documents',

	// on the home page, sort order within the category
	order: 106,

	// FOP requirement: false = not used, true = required, 'optional' = show All button
	fopRequired: false,

	// Required resources, refreshed from OWLCMS before the document is produced
	requires: ['flags_zip', 'pictures_zip', 'logos_zip'],

	// Whether this document requires athlete pictures
	requiresPictures: true,

	// User-configurable options
	options: [
		...SECTIONS.flatMap(sectionOptions),
		{
			key: 'pageLayout',
			label: 'Page Layout',
			type: 'select',
			options: [
				'A4 1 per page (A6)',
				'A4 2 per page (A6)',
				'A4 4 per page (A6)',
				'Letter 1 per page (4x6 in)',
				'Letter 2 per page (4x6 in)'
			],
			default: 'A4 4 per page (A6)',
			group: 'layout',
			groupLabel: 'Layout',
			description: 'Paper size and number of badges per sheet. Badges are made as large as possible, keeping their proportions, and centered in their space.'
		},
		{
			key: 'includeBackground',
			label: 'Include Background Image',
			type: 'boolean',
			default: true,
			group: 'layout',
			groupLabel: 'Layout',
			actions: [
				{
					action: 'downloadBackground',
					label: 'Download',
					title: 'Download the background picture',
					download: true
				},
				{
					action: 'uploadBackground',
					label: 'Upload',
					title: 'Upload a picture, to use it as the background',
					upload: true,
					confirmOverwrite: true,
					accept: '.svg,.png,.jpg,.jpeg'
				}
			],
			description: 'Draw the picture named background (svg, png or jpeg), which is with the templates, behind every card'
		},
		{
			key: 'cutMarks',
			label: 'Cut Marks',
			type: 'boolean',
			default: false,
			group: 'layout',
			groupLabel: 'Layout',
			description: 'Draw crop marks, or guide lines when badges touch, where the sheet is cut'
		},
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			default: 'en',
			group: 'layout',
			groupLabel: 'Layout',
			description: 'Language of translated texts, dates and numbers'
		},
		{
			key: 'showGrid',
			label: 'Show Grid',
			type: 'boolean',
			default: false,
			group: 'layout',
			groupLabel: 'Layout',
			description: 'Overlay the template cell grid and cell names, to compare with Excel'
		}
	],

	modalActions: [
		{
			action: 'copyAsPlugin',
			label: 'Copy as new plugin',
			title: 'Make a copy of these credentials for a meet, with templates and a background that can be changed',
			prompt: { key: 'meetName', question: 'Name of the competition for the new credentials:', default: 'competitionName' },
			closeModalOnSuccess: true
		},
		{
			action: 'downloadAsPlugin',
			label: 'Download as plugin',
			title: 'Download a copy of these credentials, for another tracker (zip file, to unpack in its plugins folder)',
			download: true
		}
	],

	// The options dialog stays open after Open, to print other badges
	keepOptionsOpen: true,

	// This document covers the whole competition
	multiPlatform: true
};
