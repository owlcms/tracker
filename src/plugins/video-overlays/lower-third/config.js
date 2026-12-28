export default {
	name: 'Lower Third',
	description: 'Video overlay with the current attempt, the athlete\'s results, the decisions and the jury reviews.',

	// Category for grouping in the UI
	category: 'attempt-information',

	// on the home page, sort order within the category
	order: 100,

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
			description: 'Language of the texts'
		},
		{
			key: 'position',
			label: 'Position',
			type: 'select',
			options: ['bottom-right', 'bottom-left', 'top-right', 'top-left'],
			choiceLabels: { 'bottom-right': 'Bottom right', 'bottom-left': 'Bottom left', 'top-right': 'Top right', 'top-left': 'Top left' },
			default: 'bottom-left',
			description: 'Screen position for the overlay'
		},
		{
			key: 'fontSize',
			label: 'Font Size',
			type: 'select',
			options: ['small', 'medium', 'large'],
			choiceLabels: { small: 'Small', medium: 'Medium', large: 'Large' },
			default: 'medium',
			description: 'Text size of the athlete\'s name and of the weight'
		},
		{
			key: 'holdSeconds',
			label: 'Result Hold (seconds)',
			type: 'select',
			options: ['5', '8', '10', '15'],
			default: '8',
			description: 'How long the decision stays before the current athlete is shown again'
		},
		{
			key: 'backgroundColor',
			label: 'Background',
			type: 'color',
			default: '#000000',
			group: 'colors',
			groupLabel: 'colors'
		},
		{
			key: 'backgroundOpacity',
			label: 'Background Opacity (%)',
			type: 'number',
			// a slider beside this color box, without a header of its own
			attachTo: 'backgroundColor',
			min: 0,
			max: 100,
			default: 85,
			group: 'colors',
			groupLabel: 'colors'
		},
		{
			key: 'timerColor',
			label: 'Athlete Timer',
			type: 'color',
			default: '#fde047',
			group: 'colors',
			groupLabel: 'colors'
		},
		{
			key: 'breakTimerColor',
			label: 'Break Timer',
			type: 'color',
			default: '#87ceeb',
			group: 'colors',
			groupLabel: 'colors'
		},
		{
			key: 'weightColor',
			label: 'Requested Weight',
			type: 'color',
			default: '#2597f1',
			group: 'colors',
			groupLabel: 'colors'
		}
	]
};
