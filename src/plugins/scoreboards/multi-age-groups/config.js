import { DISPLAY_OPTIONS, STYLE_SUB_INSTANCES, THEME_OPTIONS, themeInstances } from '../../../lib/scoreboard-themes.js';

export default {
	name: 'Scoreboard, Multiple Age Groups',
	// OWLCMS already has the translations of the name
	nameKey: 'ScoreboardMultiRanksTitle',
	description: 'The athletes of the session, with their rank in each of the age groups where they take part.',
	category: 'standard',
	order: 350,
	requiresPictures: false,

	// one instance for each theme, and a sub-instance is a style. The user can make others, with the options that they need.
	instances: true,
	subInstances: STYLE_SUB_INSTANCES,
	standardInstances: themeInstances(),

	options: [
		...THEME_OPTIONS,
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			default: 'en',
			description: 'Language of the texts'
		},
		{
			key: 'showLeaders',
			label: 'Show Leaders Section',
			type: 'boolean',
			default: true,
			description: 'Show the leaders under the athletes of the session'
		},
		{
			key: 'showRecords',
			label: 'Show Records',
			type: 'boolean',
			default: true,
			description: 'Show the records of the competition'
		},
		{
			key: 'showKgLeader',
			label: 'Show kg to Lead',
			type: 'boolean',
			default: true,
			description: 'Show the kilograms needed to take the lead of the category'
		},
		{
			key: 'showKgDelta',
			label: 'Show kg Up',
			type: 'boolean',
			default: true,
			description: 'Show the kilograms needed to move up one rank among the medals'
		},
		{
			key: 'showDecisionSection',
			label: 'Show Decision Section',
			type: 'boolean',
			default: true,
			description: 'Show the referee decisions and the jury decision at the bottom'
		},
		...DISPLAY_OPTIONS
	]
};
