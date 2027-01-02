import { revalidatedFileResponse } from './file-response.js';
import { contentTypeOf } from './plugin-files.js';

/**
 * A style sheet of a theme. It can be changed at any time, so the browsers ask each time.
 * @param {{ file?: string, text?: string } | null} content see board-themes.js
 * @param {{ name: string, other: string | null, request: Request }} options `other` is where it is when there is no content
 */
export async function styleSheetResponse(content, { name, other, request }) {
	const headers = { 'Content-Type': contentTypeOf(name), 'X-Content-Type-Options': 'nosniff' };
	if (content?.text !== undefined) return new Response(content.text, { headers: { ...headers, 'Cache-Control': 'no-cache' } });
	// what it imports, and its pictures, are then found from that address
	if (!content && other) return new Response(null, { status: 307, headers: { Location: other, 'Cache-Control': 'no-cache' } });
	return (content && await revalidatedFileResponse(content.file, { request, headers })) || new Response('Not found', { status: 404 });
}
