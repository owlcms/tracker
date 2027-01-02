import { OWLCMS_THEME_OPTION, START_LIST_DISPLAY_OPTIONS, STYLE_SUB_INSTANCES, owlcmsInstances } from '../../../lib/scoreboard-themes.js';

export default {
	name: 'Start List',
	// OWLCMS already has the translations of the name
	nameKey: 'Scoreboard.StartList',
	description: 'The athletes of the session with their entry total, before the introduction.',
	category: 'standard',
	order: 360,
	requiresPictures: false,

	// one instance for each theme, and a sub-instance is a style. The user can make others.
	instances: true,
	subInstances: STYLE_SUB_INSTANCES,
	standardInstances: owlcmsInstances(),

	options: [
		OWLCMS_THEME_OPTION,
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
