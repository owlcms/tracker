/**
 * Scoreboard Configuration
 * 
 * Metadata for the "Lifting Order" scoreboard
 */

import { DISPLAY_OPTIONS, STYLE_OPTIONS, styleInstances } from '../../../lib/scoreboard-styles.js';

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

	// The scoreboard comes with one instance for each style.
	// The user can make others, with the options that they need.
	instances: true,
	standardInstances: styleInstances(),
	
	// User-configurable options
	options: [
		...STYLE_OPTIONS,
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
