/**
 * What the public sees during a whole session: the start list, a scoreboard, and the medals. Each is a page of its own, shown in
 * a frame. The scoreboards know nothing about it.
 */
import { STYLE_SUB_INSTANCES } from '../../lib/scoreboard-themes.js';

export default {
	name: 'Scoreboard with Start List and Medals',
	description: 'A scoreboard that gives way to the start list for the introduction, and to the medals for the medal ceremony.',
	category: 'standard',
	order: 400,
	requiresPictures: false,

	// the view also depends on the clock of the break
	refreshOnDecision: true,

	// the style of the three pages. It is for the public when the address says nothing.
	subInstances: {
		...STYLE_SUB_INSTANCES, default: 'public', visibleWhen: undefined,
		inAddress: { ...STYLE_SUB_INSTANCES.inAddress, nogrid: { public: 'false' }, public: {} }
	},

	options: [
		{
			key: 'scoreboardUrl',
			label: 'Scoreboard',
			type: 'text',
			default: '/start-order/owlcms',
			description: 'Address of the scoreboard: a page of the tracker, or a page of OWLCMS that starts with /displays. The platform is added.'
		},
		{
			key: 'startListUrl',
			label: 'Start List',
			type: 'text',
			default: '/start-list/owlcms',
			description: 'Shown until the introduction is done. If this is empty, the scoreboard stays.'
		},
		{
			key: 'medalsUrl',
			label: 'Medals',
			type: 'text',
			default: '/medals/owlcms',
			description: 'Shown during the medal ceremony. If this is empty, the scoreboard stays.'
		},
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
