export default {
	name: 'Replays',
	description: 'The latest replay from the replays server, in a full-screen player.',
	category: 'jury',
	order: 260,
	customSSE: true,
	fopRequired: false,
	standalone: true,
	options: [
		{
			key: 'replaysBaseUrl',
			label: 'Replays Server URL',
			type: 'text',
			default: 'http://localhost:8091',
			description: 'Address of the replays server, such as http://192.168.1.50:8091'
		},
		{
			key: 'replayToken',
			label: 'Replays token',
			type: 'password',
			default: '',
			description: 'Viewer token generated in Video, if access tokens are enabled.'
		},
		{
			key: 'enableSlowMotion',
			label: 'Enable Slow Motion',
			type: 'boolean',
			default: false,
			description: 'Show the button that plays the replay at half speed'
		}
	]
};