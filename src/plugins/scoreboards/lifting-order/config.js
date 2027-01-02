/**
 * Scoreboard Configuration
 * 
 * Metadata for the "Lifting Order" scoreboard
 */

import { CURRENT_ATTEMPT_OPTION, DECISION_SECTION_OPTION, DEFAULT_INSTANCES, DISPLAY_OPTIONS, LOOK_OPTIONS } from '../../../lib/scoreboard-themes.js';

export default {
	// Display name
	name: 'Lifting Order',
	// OWLCMS already has the translations of the name
	nameKey: 'DisplayParameters.LiftingOrder',
	
	// Description on the home page. The name and the description are translated: see src/lib/home-texts.js
	description: 'The athletes of the session, in lifting order.',
	
	// Category for grouping in the UI
	category: 'standard',
	
	// on the home page, sort order within the category
	order: 200,

	// Whether this scoreboard requires athlete pictures
	requiresPictures: false,

	// it comes with one instance, and the user can make others, with other options. The theme and the style are those of all the scoreboards, unless they
	// are pinned in the instance.
	instances: true,
	standardInstances: DEFAULT_INSTANCES,
	
	// User-configurable options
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
