import { fileResponse } from '$lib/server/file-response.js';
import { contentTypeOf, pluginFile } from '$lib/server/plugin-files.js';
import { scoreboardRegistry } from '$lib/server/scoreboard-registry.js';

/** A file of a plugin of the plugins folder. It can be replaced at any time, so the browsers ask each time. */
export async function GET({ params, request }) {
	await scoreboardRegistry.initialize();
	const file = pluginFile(scoreboardRegistry.getScoreboard(params.plugin), params.file);
	const headers = { 'Content-Type': contentTypeOf(params.file), 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
	return (file && await fileResponse(file, { request, headers })) || new Response('Not found', { status: 404 });
}
