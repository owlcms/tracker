export default {
	name: 'Competition Name',
	description: 'Video overlay with the name of the competition.',
	category: 'video',

	// the same page is used for all the platforms
	fopRequired: false,

	options: [
		{ key: 'backgroundColor', label: 'Background', type: 'color', default: '#1e3a8a', description: 'Color behind the name' }
	]
};
