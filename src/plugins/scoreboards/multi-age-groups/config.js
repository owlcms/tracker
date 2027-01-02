import { CURRENT_ATTEMPT_OPTION, DECISION_SECTION_OPTION, DEFAULT_INSTANCES, DISPLAY_OPTIONS, LOOK_OPTIONS } from '../../../lib/scoreboard-themes.js';

export default {
	name: 'Scoreboard, Multiple Age Groups',
	// OWLCMS already has the translations of the name
	nameKey: 'ScoreboardMultiRanksTitle',
	description: 'The athletes of the session, with their rank in each of the age groups where they take part.',
	category: 'standard',
	order: 350,
	requiresPictures: false,

	// it comes with one instance, and the user can make others, with other options. The theme and the style are those of all the scoreboards, unless they
	// are pinned in the instance.
	instances: true,
	standardInstances: DEFAULT_INSTANCES,

	options: [
		...LOOK_OPTIONS,
		CURRENT_ATTEMPT_OPTION,
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			// blank: that of the person who looks at the page, as on the home page
			floating: true,
			default: '',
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
		DECISION_SECTION_OPTION,
		...DISPLAY_OPTIONS
	]
};
