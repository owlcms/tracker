import stylesheet from '$lib/styles/lumo-ui.css?raw';

export function GET() {
	return new Response(stylesheet, {
		headers: {
			'content-type': 'text/css; charset=utf-8',
			'cache-control': 'no-cache'
		}
	});
}
