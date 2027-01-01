import { themeContent } from '$lib/server/board-themes.js';
import { revalidatedFileResponse } from '$lib/server/file-response.js';
import { contentTypeOf } from '$lib/server/plugin-files.js';

/** A file of a theme of the boards of OWLCMS. It can be changed at any time, so the browsers ask each time. */
export async function GET({ params, request }) {
	const content = themeContent(params.theme, params.file);
	const headers = { 'Content-Type': contentTypeOf(params.file), 'X-Content-Type-Options': 'nosniff' };
	if (content?.text !== undefined) return new Response(content.text, { headers: { ...headers, 'Cache-Control': 'no-cache' } });
	return (content && await revalidatedFileResponse(content.file, { request, headers })) || new Response('Not found', { status: 404 });
}
