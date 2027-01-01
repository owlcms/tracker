import { describe, expect, it } from 'vitest';
import stylesheet from '$lib/styles/lumo-ui.css?raw';
import { GET } from '../src/routes/plugin-styles/lumo.css/+server.js';

describe('shared plugin stylesheet', () => {
	it('serves the current Lumo stylesheet with a CSS content type', async () => {
		const response = GET();
		expect(response.headers.get('content-type')).toBe('text/css; charset=utf-8');
		expect(response.headers.get('cache-control')).toBe('no-cache');
		expect(await response.text()).toBe(stylesheet);
	});
});
