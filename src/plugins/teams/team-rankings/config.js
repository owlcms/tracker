export default {
	name: 'Team Rankings',
	description: 'Team rankings of the championships, shown page by page.',
	category: 'team',
	order: 110,
	fopRequired: false,
	requiresPictures: false,
	// Only plugin that computes GAMX locally (team aggregation), so it pulls the GAMX param tables.
	requires: ['gamx_zip'],
	additionalDependencies: ['exceljs'],
	modalActions: [
		{
			action: 'exportResults',
			label: 'Export Results',
			title: 'Export the team results to Excel',
			download: true
		}
	],
	options: [
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			default: 'en',
			group: 'display',
			description: 'Language of the texts'
		},
		{
			key: 'championships',
			label: 'Championship Filter',
			type: 'multiselect',
			options: 'dynamic:championships',
			default: '',
			group: 'display',
			description: 'Championships to show. None selected: all the active championships.'
		},
		{
			key: 'onlyTotalPoints',
			label: 'Only Use Total Points',
			type: 'boolean',
			default: false,
			group: 'display',
			description: 'When teams are ranked by points, count the points of the total only, without those of the snatch and of the clean & jerk'
		},
		{
			key: 'teamLimit',
			label: 'Teams Shown',
			type: 'number',
			default: 0,
			min: 0,
			max: 100,
			group: 'display',
			description: 'Number of teams to show, from the first. 0: all the teams.'
		},
		{
			key: 'pageSize',
			label: 'Rows Per Page',
			type: 'number',
			default: 10,
			min: 5,
			max: 25,
			group: 'display',
			description: 'Maximum number of teams on each page'
		},
		{
			key: 'pagePauseMs',
			label: 'Time per Page (ms)',
			type: 'number',
			default: 5000,
			min: 1000,
			max: 15000,
			group: 'display',
			description: 'Time before the next page, once all the rows are shown'
		},
		{
			key: 'sweepDurationMs',
			label: 'Row Animation (ms)',
			type: 'number',
			default: 1200,
			min: 200,
			max: 5000,
			group: 'display',
			description: 'Time taken by the rows to appear, from top to bottom'
		},
		{
			key: 'smhfOverrideSinclairYear',
			label: 'Sinclair Year for SMHF',
			type: 'select',
			options: ['2020', '2024', '2028'],
			default: '2020',
			group: 'smhf',
			groupLabel: 'SMHF',
			description: 'Year of the Sinclair coefficients used to calculate the SMHF scores. OWLCMS uses 2020.'
		},
		{
			key: 'smhfAgeFactorYear',
			label: 'Age Factor Year for SMHF',
			type: 'select',
			options: ['2020', '2025'],
			default: '2020',
			group: 'smhf',
			groupLabel: 'SMHF',
			description: 'Year of the masters age factors used to calculate the SMHF scores. 2020 is the standard table.'
		}
	]
};