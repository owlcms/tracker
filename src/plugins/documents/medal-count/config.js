/**
 * Scoreboard Configuration
 *
 * Metadata for the "Medal Count" document
 */

export default {
	// Display name
	name: 'Medal Count',

	// Description on the home page. The name and the description are translated: see src/lib/home-texts.js
	description: 'Number of gold, silver and bronze medals needed for each session.',

	// Category for grouping in the UI
	category: 'documents',

	// on the home page, sort order within the category
	order: 105,

	// FOP requirement: false = not used, true = required, 'optional' = show All button
	fopRequired: false,

	// Whether this scoreboard requires athlete pictures
	requiresPictures: false,

	// User-configurable options
	options: [
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			default: 'en',
			group: 'general',
			groupLabel: 'General',
			description: 'Language of the texts'
		}
	],

	// This document aggregates the whole competition
	multiPlatform: true
};
