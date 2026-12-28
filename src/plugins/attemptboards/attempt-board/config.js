/**
 * Attempt Board - Full screen display for current athlete
 * 
 * Matches the OWLCMS Attempt Board layout:
 * - Athlete name (last name, first name)
 * - Team name
 * - Start number in colored box
 * - Category
 * - Weight in kg (large, cyan)
 * - Barbell/plates visualization
 * - Attempt info (e.g., "C. & J. #2")
 * - Timer countdown (large, yellow/green)
 * - Decision lights (down signal or referee decisions), jury votes and review votes
 * - Jury Good Lift / No Lift card
 */

export default {
	name: 'Attempt Board',
	// OWLCMS already has the translations of the name
	nameKey: 'AttemptBoard',
	description: 'Full-screen display of the current athlete, with the weight, plates, clock and decisions.',
	category: 'attempt-information',
	order: 30,
	requiresPictures: false,
	// the athlete under review and the review label are computed on the server
	refreshOnDecision: true,
	
	options: [
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			default: 'en',
			description: 'Language of the texts'
		},
		{
			key: 'showPlates',
			label: 'Show Plates',
			type: 'boolean',
			default: true,
			description: 'Show the plates on the bar'
		},
		{
			key: 'threeDPlates',
			label: '3D Plates',
			type: 'boolean',
			default: true,
			description: 'Draw the bar and the plates in 3D'
		},
		{
			key: 'platesGallery',
			label: 'Plates Gallery',
			type: 'boolean',
			default: false,
			description: 'Show the loading of the bar for any weight, to check the plates and the colors of the bars'
		},
		{
			key: 'showTimer',
			label: 'Show Timer',
			type: 'boolean',
			default: true,
			description: 'Show countdown timer'
		},
		{
			key: 'showDecisions',
			label: 'Show Decisions',
			type: 'boolean',
			default: true,
			description: 'Show referee decision lights'
		},
		{
			key: 'showJuryVotes',
			label: 'Show Jury Votes',
			type: 'select',
			options: ['auto', 'true', 'false'],
			choiceLabels: { auto: 'As set in OWLCMS', true: 'Yes', false: 'No' },
			default: 'auto',
			description: 'Show the circles of the jury under the referee lights'
		},
		{
			key: 'juryCardSeconds',
			label: 'Jury Card Duration (seconds)',
			type: 'number',
			default: 5,
			min: 0,
			description: 'How long the decision of the jury stays on the screen. 0: it is not shown'
		}
	]
};
