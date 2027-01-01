import { OWLCMS_STYLE_OPTION, START_LIST_DISPLAY_OPTIONS, owlcmsInstances } from '../../../lib/scoreboard-styles.js';

export default {
	name: 'Start List',
	// OWLCMS already has the translations of the name
	nameKey: 'Scoreboard.StartList',
	description: 'The athletes of the session with their entry total, before the introduction.',
	category: 'standard',
	order: 360,
	requiresPictures: false,

	// one instance for each style. The user can make others, which have their own style sheets.
	instances: true,
	standardInstances: owlcmsInstances(),

	options: [
		OWLCMS_STYLE_OPTION,
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			default: 'en',
			description: 'Language of the texts'
		},
		...START_LIST_DISPLAY_OPTIONS
	]
};
