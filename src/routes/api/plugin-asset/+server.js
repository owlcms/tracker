/**
 * Files that a plugin serves by name, such as its graphics.
 *
 * GET /api/plugin-asset?plugin=stream-control&name=background&v=<version of the content>
 *
 * A plugin exports `getAsset({ name, options, instance })`, which returns `{ content, contentType }`, or `{ file, contentType }` for a
 * file to stream, such as a video, or null for an unknown name.
 * Only what the plugin answers for is served: the name is never used here as a path.
 */

import { scoreboardRegistry } from '$lib/server/scoreboard-registry.js';
import { buildOptions } from '$lib/server/build-options.js';
import { fileResponse } from '$lib/server/file-response.js';

export async function GET({ url, request }) {
	await scoreboardRegistry.initialize();

	const scoreboard = scoreboardRegistry.getScoreboard(url.searchParams.get('plugin'));
	const name = url.searchParams.get('name');
	if (!scoreboard?.getAsset || !name) return new Response('Not found', { status: 404 });

	const options = buildOptions({
		scoreboard,
		url,
		reservedKeys: new Set(['plugin', 'name', 'v', 'play']),
		registry: scoreboardRegistry
	});
	const asset = await scoreboard.getAsset({ name, options });
	if (!asset) return new Response('Not found', { status: 404 });

	// an address with the version of its content can be kept; `play` makes a new address to start an animation again
	const keep = url.searchParams.has('v') && !url.searchParams.has('play');
	const headers = {
		'Content-Type': asset.contentType,
		'Cache-Control': keep ? 'public, max-age=31536000, immutable' : 'no-store',
		// an SVG opened by itself must not run scripts
		'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
		'X-Content-Type-Options': 'nosniff'
	};
	if (!asset.file) return new Response(asset.content, { headers });
	return (await fileResponse(asset.file, { request, headers })) || new Response('Not found', { status: 404 });
}
