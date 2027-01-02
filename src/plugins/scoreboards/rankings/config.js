/**
 * Rankings Scoreboard Configuration
 * Shows athletes sorted by total (highest first) for the current session
 */

import { DISPLAY_OPTIONS, STYLE_SUB_INSTANCES, THEME_OPTIONS, themeInstances } from '../../../lib/scoreboard-themes.js';

export default {
	name: 'Rankings',
	// OWLCMS already has the translations of the name
	nameKey: 'Scoreboard.RankingOrder',
	description: 'The athletes of the session, in ranking order.',
	
	// Category for grouping in the UI
	category: 'standard',
	
	// on the home page, sort order within the category
	order: 300,

	// Whether this scoreboard requires athlete pictures
	requiresPictures: false,

	// The scoreboard comes with one instance for each theme, and a sub-instance is a style.
	// The user can make others, with the options that they need. In OWLCMS, the leaders are not shown with the rankings.
	instances: true,
	subInstances: STYLE_SUB_INSTANCES,
	standardInstances: themeInstances([{ key: 'showLeaders', default: false }]),
	
	options: [
		...THEME_OPTIONS,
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
