import { DISPLAY_OPTIONS, OWLCMS_STYLE_OPTION, owlcmsInstances } from '../../../lib/scoreboard-styles.js';

export default {
	name: 'Medals',
	// OWLCMS already has the translations of the name
	nameKey: 'CeremonyType.MEDALS',
	description: 'The medalists of the categories that are finished. During a medal ceremony, those of the ceremony.',
	category: 'standard',
	order: 370,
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
