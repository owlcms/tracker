import { readFileSync } from 'fs';
import { dropinClientFile } from '$lib/server/plugin-loader.js';

/** The pages of the drop-in plugins. An address contains the version of the plugin, so what it gives never changes. */
export function GET({ params }) {
	const file = dropinClientFile(params.path);
	if (!file) return new Response('Not found', { status: 404 });
	return new Response(readFileSync(file), {
		headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=31536000, immutable' }
	});
}
