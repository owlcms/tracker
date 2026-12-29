/**
 * Scoreboard Configuration
 * 
 * Metadata for the "Team Scoreboard" scoreboard
 */

export default {
	// Display name
	name: 'Team Scoreboard',

	// Description on the home page. The name and the description are translated: see src/lib/home-texts.js
	description: 'Athletes grouped by team, with the current and predicted scores.',

	// Category for grouping in the UI
	category: 'team',

	// on the home page, sort order within the category
	order: 100,

	// Required resources that must be loaded before this plugin can render
	// When accessed, missing resources will be requested from OWLCMS via 428
	// Computes GAMX team scoring locally, so it pulls the GAMX param tables.
	requires: ['flags_zip', 'gamx_zip'],

	// Whether this scoreboard requires athlete pictures
	requiresPictures: false,

	// Runtime dependencies that are not bundled (externalized)
	additionalDependencies: ['exceljs'],

	// The results of the whole competition, whatever the platform
	modalActions: [
		{
			action: 'exportResults',
			label: 'Export Results',
			title: 'Export the team results to Excel',
			download: true
		}
	],

	// User-configurable options
	options: [
		{
			key: 'scoringSystem',
			label: 'Scoring System',
			type: 'select',
			options: ['Sinclair', 'SMHF', 'Q-Points', 'Q-Masters', 'GAMX', 'GAMX-M', 'GAMX-A', 'GAMX-U', 'TeamPoints'],
			choiceLabels: { TeamPoints: 'Team Points' },
			default: 'Sinclair',
			group: 'display',
			description: 'Team Points gives points for the ranks, for the total or for each lift according to the medals of the competition. There are no predicted scores then.'
		},
		{
			key: 'gender',
			label: 'Gender',
			type: 'select',
			options: ['M', 'F', 'MF', 'Current'],
			choiceLabels: { M: 'Men', F: 'Women', MF: 'Mixed', Current: 'Current' },
			default: 'Current',
			group: 'display',
			description: 'Current: the scoreboard follows the gender of the current athlete. Otherwise the scoreboard always shows the same teams.'
		},
		{
			key: 'currentAttemptInfo',
			label: 'Show Current Attempt Info',
			type: 'boolean',
			default: true,
			group: 'display',
			description: 'Show the current athlete at the top'
		},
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
			key: 'fixedTeamOrder',
			label: 'Keep Teams in Fixed Order',
			type: 'boolean',
			default: true,
			group: 'display',
			description: 'Keep teams in alphabetical order instead of re-sorting them by score'
		},
		{
			key: 'showPredicted',
			label: 'Show Predicted Totals',
			type: 'boolean',
			default: false,
			group: 'display',
			description: 'Show the columns for the predicted total and score'
		},
		{
			key: 'cjDecl',
			label: 'Include Clean & Jerk Declaration',
			type: 'boolean',
			default: true,
			group: 'display',
			description: 'Use the first clean & jerk attempt in the predicted total'
		},
		{
			key: 'enforceBombout',
			label: 'No Total After Three Failed Attempts',
			type: 'boolean',
			default: false,
			group: 'scoring',
			description: 'IWF rule: an athlete who fails the three attempts of the snatch or of the clean & jerk has no total, and no score'
		},
		{
			key: 'allAthletes',
			label: 'Include All Athletes',
			type: 'boolean',
			default: true,
			group: 'scoring',
			description: 'Count all the athletes in the score of the team, instead of the best ones'
		},
		{
			key: 'exportOnlyScoringAthletes',
			label: 'Export Only the Athletes Included in the Team Score',
			type: 'boolean',
			default: true,
			group: 'export',
			groupLabel: 'Export',
			description: 'The Excel files have only the athletes who count in the score of their team'
		},
		{
			key: 'topM',
			label: 'Best Scores, Men\'s Team',
			type: 'number',
			default: 4,
			min: 1,
			max: 10,
			group: 'scoring',
			disabledBy: 'allAthletes',
			description: 'Number of athletes who count in the score of a men\'s team'
		},
		{
			key: 'topF',
			label: 'Best Scores, Women\'s Team',
			type: 'number',
			default: 4,
			min: 1,
			max: 10,
			group: 'scoring',
			disabledBy: 'allAthletes',
			description: 'Number of athletes who count in the score of a women\'s team'
		},
		{
			key: 'topMFm',
			label: 'Best Men\'s Scores, Mixed Team',
			type: 'number',
			default: 2,
			min: 1,
			max: 10,
			group: 'scoring',
			disabledBy: 'allAthletes',
			description: 'Number of men who count in the score of a mixed team'
		},
		{
			key: 'topMFf',
			label: 'Best Women\'s Scores, Mixed Team',
			type: 'number',
			default: 2,
			min: 1,
			max: 10,
			group: 'scoring',
			disabledBy: 'allAthletes',
			description: 'Number of women who count in the score of a mixed team'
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
