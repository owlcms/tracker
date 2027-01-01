import { themeFile } from '$lib/server/board-themes.js';
import { revalidatedFileResponse } from '$lib/server/file-response.js';
import { contentTypeOf } from '$lib/server/plugin-files.js';

/** A file of a theme of the boards of OWLCMS. It can be changed at any time, so the browsers ask each time. */
export async function GET({ params, request }) {
	const file = themeFile(params.theme, params.file);
	const headers = { 'Content-Type': contentTypeOf(params.file), 'X-Content-Type-Options': 'nosniff' };
	return (file && await revalidatedFileResponse(file, { request, headers })) || new Response('Not found', { status: 404 });
}
