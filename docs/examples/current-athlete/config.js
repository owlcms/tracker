export default {
	name: 'Current Athlete',
	description: 'Video overlay with the name and the team of the current athlete.',
	category: 'video',

	// each platform has its own page: /current-athlete?fop=A
	fopRequired: true,

	options: [
		{ key: 'backgroundColor', label: 'Background', type: 'color', default: '#1e3a8a', description: 'Color behind the name' }
	]
};
