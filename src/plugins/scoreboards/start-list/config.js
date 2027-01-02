import { DEFAULT_INSTANCES, LOOK_OPTIONS, START_LIST_DISPLAY_OPTIONS } from '../../../lib/scoreboard-themes.js';

export default {
	name: 'Start List',
	// OWLCMS already has the translations of the name
	nameKey: 'Scoreboard.StartList',
	description: 'The athletes of the session with their entry total, before the introduction.',
	category: 'standard',
	order: 360,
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
		...START_LIST_DISPLAY_OPTIONS
	]
};
