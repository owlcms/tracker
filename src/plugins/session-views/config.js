/**
 * What the public sees during a whole session: the start list, a scoreboard, and the medals. Each is a page of its own, shown in
 * a frame. The scoreboards know nothing about it.
 */
import { DEFAULT_INSTANCES, LOOK_OPTIONS } from '../../lib/scoreboard-themes.js';

export default {
	name: 'Scoreboard with Ceremonies',
	description: 'Scoreboard that switches during introductions and medals, and shows celebrations.',
	category: 'standard',
	order: 400,
	requiresPictures: false,

	// the view also depends on the clock of the break
	refreshOnDecision: true,

	// one instance, as the scoreboards. Its theme and its style are those of the three pages.
	instances: true,
	standardInstances: DEFAULT_INSTANCES,

	options: [
		...LOOK_OPTIONS,
		{
			key: 'scoreboardUrl',
			label: 'Scoreboard',
			type: 'text',
			default: '/start-order',
			description: 'Address of the scoreboard: a page of the tracker, or a page of OWLCMS that starts with /displays. The platform is added, and the theme and the style unless the address has them.'
		},
		{
			key: 'startListUrl',
			label: 'Start List',
			type: 'text',
			default: '/start-list',
			description: 'Shown until the introduction is done. If this is empty, the scoreboard stays.'
		},
		{
			key: 'medalsUrl',
			label: 'Medals',
			type: 'text',
			default: '/medals',
			description: 'Shown during the medal ceremony. If this is empty, the scoreboard stays.'
		},
		{
			key: 'celebrationVideos',
			label: 'Celebration Videos',
			type: 'boolean',
			default: true,
			description: 'Show the goodLift, noLift and newRecord videos or animations of the theme at each decision. Nothing is shown when the theme has none.'
		},
		{
			key: 'videoMuted',
			label: 'Mute Celebration Videos',
			type: 'boolean',
			default: true,
			description: 'Browsers can refuse to start a video that has sound. Uncheck only if the browser allows it.'
		},
		{
			key: 'language',
			label: 'Language',
			type: 'select',
			options: 'dynamic:locales',
			// blank: that of the person who looks at the page, as on the home page
			floating: true,
			default: '',
			description: 'Language of the texts'
		}
	]
};
