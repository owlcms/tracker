/**
 * Scoreboard Configuration
 * 
 * Metadata for the "Referee Assignments" scoreboard
 */

export default {
	// Display name
	name: 'Referee Assignments',
	
	// Description on the home page. The name and the description are translated: see src/lib/home-texts.js
	description: 'The referees and other officials of each session, in one table.',
	
	// Category for grouping in the UI
	category: 'documents',
	
	// on the home page, sort order within the category
	order: 100,
	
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
			description: 'Language of the texts'
		}
	],
	
	// This scoreboard works with any FOP (doesn't need current athlete data)
	multiPlatform: true
};
