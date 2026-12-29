export default {
	name: 'Clock',
	description: 'Full-screen clock of the platform: the time of the athlete, or the time of the break.',
	category: 'attempt-information',
	order: 40,

	// each platform has its own page: /clock?fop=A
	fopRequired: true,

	// the colors are set for each platform (cogwheel of the platform); the other options are the same for all
	options: [
		{ key: 'digitColor', label: 'Digits', type: 'color', default: '#ffff00', perPlatform: true, description: 'Color of the digits' },
		{ key: 'backgroundColor', label: 'Background', type: 'color', default: '#000000', perPlatform: true, description: 'Color of the screen behind the digits' },
		{
			key: 'fontName',
			label: 'Font',
			type: 'select',
			options: ['Courier New', 'Consolas', 'Lucida Console', 'Cascadia Mono', 'Menlo', 'Monaco', 'Andale Mono', 'Courier'],
			choiceLabels: {
				'Courier New': 'Courier New (Windows and macOS)',
				Consolas: 'Consolas (Windows)',
				'Lucida Console': 'Lucida Console (Windows)',
				'Cascadia Mono': 'Cascadia Mono (Windows 11)',
				Menlo: 'Menlo (macOS)',
				Monaco: 'Monaco (macOS)',
				'Andale Mono': 'Andale Mono (macOS)',
				Courier: 'Courier (macOS)'
			},
			default: 'Courier New',
			description: 'Fixed-width font of the digits. A computer that does not have it uses another fixed-width font.'
		},
		{
			key: 'digitSize',
			label: 'Size (% of the screen height)',
			type: 'number',
			min: 5,
			max: 100,
			default: 60,
			description: 'Size of the digits, as a percentage of the height of the screen'
		}
	]
};
