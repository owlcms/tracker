/**
 * Attempt Board - Full screen display for the current athlete
 *
 * The board is the one of OWLCMS, with its style sheets: see docs-extra/standard/attempt-board.md
 */

import { DEFAULT_INSTANCES, LOOK_OPTIONS } from '../../../lib/scoreboard-themes.js';

export default {
	name: 'Attempt Board',
	// OWLCMS already has the translations of the name
	nameKey: 'AttemptBoard',
	description: 'Full-screen display of the current athlete, with the weight, plates, clock and decisions.',
	category: 'standard',
	order: 30,
	requiresPictures: false,
	// the athlete under review and the review label are computed on the server
	refreshOnDecision: true,
	
	// it comes with one instance, and the user can make others, with other options. The theme and the style are those of all the scoreboards, unless they
	// are pinned in the instance.
	instances: true,
	standardInstances: DEFAULT_INSTANCES,

	options: [
		...LOOK_OPTIONS,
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
