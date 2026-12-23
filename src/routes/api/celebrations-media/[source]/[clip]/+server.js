import { error } from '@sveltejs/kit';
import { join } from 'node:path';
import { getCelebrationsMediaDirectory } from '$lib/server/celebrations-media.js';
import { fileResponse } from '$lib/server/file-response.js';

const CLIP_FILENAMES = {
	'good-lift': 'goodLift.mp4',
	'no-lift': 'noLift.mp4',
	'new-record': 'newRecord.mp4'
};

export async function GET({ params, request }) {
	const directory = getCelebrationsMediaDirectory(params.source);
	const filename = CLIP_FILENAMES[params.clip];
	if (!directory || !filename) {
		throw error(404, 'Celebrations media source is unavailable');
	}

	const response = await fileResponse(join(directory, filename), {
		request,
		headers: { 'Cache-Control': 'no-store', 'Content-Type': 'video/mp4' }
	});
	if (!response) {
		throw error(404, 'Celebrations media clip is unavailable');
	}
	return response;
}
