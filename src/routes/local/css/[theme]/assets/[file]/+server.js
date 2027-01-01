import { basename } from 'node:path';
import { fileResponse } from '$lib/server/file-response.js';
import { contentTypeOf } from '$lib/server/plugin-files.js';
import { themeAsset } from '$lib/server/theme-assets.js';

/** A logo, a background or a video of a theme. It can be replaced at any time, so the browsers ask each time. */
export async function GET({ params, request }) {
	const file = themeAsset(params.theme, params.file);
	const headers = { 'Content-Type': contentTypeOf(basename(file ?? '')), 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
	return (file && await fileResponse(file, { request, headers })) || new Response('Not found', { status: 404 });
}
