/**
 * Scoreboard Configuration
 * 
 * Metadata for the "Attempt Bar" scoreboard
 */

export default {
	// Display name
	name: 'Attempt Bar',
	
	// Description on the home page. The name and the description are translated: see src/lib/home-texts.js
	description: 'The current athlete in one bar, with the attempt, weight, clock or decisions, and the results underneath. Can be used as a video overlay.',
	
	// Category for grouping in the UI
	category: 'attempt-information',
	
	// on the home page, sort order within the category
	order: 200,

	// Whether this scoreboard requires athlete pictures
	requiresPictures: false,

	// the board is computed on the server, also for decisions and jury votes
	refreshOnDecision: true,
	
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
	]
};
