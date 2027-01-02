/**
 * What the public sees during a whole session: the start list, a scoreboard, and the medals. Each is a page of its own, shown in
 * a frame. The scoreboards know nothing about it.
 */
export default {
	name: 'Scoreboard with Start List and Medals',
	description: 'A scoreboard that gives way to the start list for the introduction, and to the medals for the medal ceremony.',
	category: 'standard',
	order: 400,
	requiresPictures: false,

	// the view also depends on the clock of the break
	refreshOnDecision: true,

	options: [
		{
			key: 'scoreboardUrl',
			label: 'Scoreboard',
			type: 'text',
			default: '/start-order/nogrid',
			description: 'Address of the scoreboard: a page of the tracker, or a page of OWLCMS that starts with /displays. The platform is added.'
		},
		{
			key: 'startListUrl',
			label: 'Start List',
			type: 'text',
			default: '/start-list/nogrid',
			description: 'Shown until the introduction is done. If this is empty, the scoreboard stays.'
		},
		{
			key: 'medalsUrl',
			label: 'Medals',
			type: 'text',
			default: '/medals/nogrid',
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
