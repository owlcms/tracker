export default {
	name: 'Lower Third - Minimal Status',
	description: 'Minimal overlay showing current athlete, weight, timer, and decision lights. Transparent background for video overlay.',
	
	// Category for grouping in the UI
	category: 'video-overlay',
	
	// on the home page, sort order within the category
	order: 100,

	// Lower-third scoreboard marker
	isLowerThird: true,
	
	// Whether this scoreboard requires athlete pictures
	requiresPictures: false,

	// the jury review is computed on the server, also for jury votes
	refreshOnDecision: true,
	
	options: [
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			default: 'en',
			description: 'Choose scoreboard text language'
		},
		{
			key: 'position',
			label: 'Position',
			type: 'select',
			options: ['bottom-right', 'bottom-left', 'top-right', 'top-left'],
			default: 'bottom-left',
			description: 'Screen position for the overlay'
		},
		{
			key: 'fontSize',
			label: 'Font Size',
			type: 'select',
			options: ['small', 'medium', 'large'],
			default: 'medium',
			description: 'Text size for athlete name and weight'
		},
		{
			key: 'holdSeconds',
			label: 'Result Hold (seconds)',
			type: 'select',
			options: ['5', '8', '10', '15'],
			default: '8',
			description: 'How long the final call stays before the current athlete returns'
		}
	]
};
