export default {
	name: 'Celebrations',
	description: 'An OWLCMS scoreboard, with a video shown for good lifts, no lifts and new records.',
	category: 'video',
	order: 100,
	requiresPictures: false,
	options: [
		{
			key: 'scoreboardUrl',
			label: 'OWLCMS Scoreboard URL',
			type: 'text',
			default: '',
			description: 'Required. Address of the OWLCMS scoreboard to show, such as /displays/scoreboard?fop=A&token=...'
		},
		{
			key: 'localVideoDirectory',
			label: 'Local Celebration Video Folder',
			type: 'text',
			default: '',
			description: 'Optional. Full path of a folder on the tracker computer with goodLift.mp4, noLift.mp4 and newRecord.mp4. It is used instead of the three addresses.'
		},
		{
			key: 'videoGoodLiftUrl',
			label: 'Good Lift Video URL',
			type: 'text',
			default: '',
			description: 'Video shown for a good lift, when no local folder is given'
		},
		{
			key: 'videoNoLiftUrl',
			label: 'No Lift Video URL',
			type: 'text',
			default: '',
			description: 'Video shown for a no lift, when no local folder is given'
		},
		{
			key: 'videoNewRecordUrl',
			label: 'New Record Video URL',
			type: 'text',
			default: '',
			description: 'Video shown for a new record, when no local folder is given'
		},
		{
			key: 'videoMuted',
			label: 'Mute Celebration Videos',
			type: 'boolean',
			default: true,
			description: 'Browsers can refuse to start a video that has sound. Uncheck only if the browser allows it.'
		}
	]
};