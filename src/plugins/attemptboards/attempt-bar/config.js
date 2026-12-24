/**
 * Scoreboard Configuration
 * 
 * Metadata for the "Attempt Bar" scoreboard
 */

export default {
	// Display name
	name: 'Attempt Bar',
	
	// Description for AI assistants
	description: 'Replica of the OWLCMS current athlete display: one bar with the athlete, attempt, weight, clock or decision lights, and the athlete results underneath. Shows jury reviews and verdicts. Useful for overlay graphics.',
	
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
			description: 'Choose scoreboard text language'
		}
	]
};
