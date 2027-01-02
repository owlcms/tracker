import { themeContent } from '$lib/server/board-themes.js';
import { revalidatedFileResponse } from '$lib/server/file-response.js';
import { contentTypeOf } from '$lib/server/plugin-files.js';

/** A style sheet of a theme of the user. It can be changed at any time, so the browsers ask each time. */
export async function GET({ params, request }) {
	const { file, other } = themeContent(params.theme, params.place, params.file) ?? {};
	// what it imports is then found from that address
	if (other) return new Response(null, { status: 307, headers: { Location: other, 'Cache-Control': 'no-cache' } });
	const headers = { 'Content-Type': contentTypeOf(params.file), 'X-Content-Type-Options': 'nosniff' };
	return (file && await revalidatedFileResponse(file, { request, headers })) || new Response('Not found', { status: 404 });
}
