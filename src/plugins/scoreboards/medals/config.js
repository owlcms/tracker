import { DEFAULT_INSTANCES, DISPLAY_OPTIONS, LOOK_OPTIONS } from '../../../lib/scoreboard-themes.js';

export default {
	name: 'Medals',
	// OWLCMS already has the translations of the name
	nameKey: 'CeremonyType.MEDALS',
	description: 'The medalists of the categories that are finished. During a medal ceremony, those of the ceremony.',
	category: 'standard',
	order: 370,
	requiresPictures: false,

	// it comes with one instance, and the user can make others, with other options. The theme and the style are those of all the scoreboards, unless they
	// are pinned in the instance.
	instances: true,
	standardInstances: DEFAULT_INSTANCES,

	options: [
		...LOOK_OPTIONS,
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
		...DISPLAY_OPTIONS
	]
};
