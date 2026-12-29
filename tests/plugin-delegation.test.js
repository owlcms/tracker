import { describe, expect, it } from 'vitest';

import { inheritCoreConfig, isCore, pageTypes } from '../src/lib/server/plugin-delegation.js';

const core = {
	name: 'Core',
	instances: 'core',
	customSSE: true,
	category: 'video',
	pages: [{ key: 'view', component: 'page-view.svelte' }],
	options: [
		{ key: 'language', type: 'select', default: 'en' },
		{ key: 'host', type: 'text', default: '' }
	]
};

describe('instance of a core', () => {
	it('inherits everything but instances, and keeps what it declares', () => {
		const config = inheritCoreConfig(core, { name: 'My meet', delegateTo: 'x/core' });
		expect(config).toMatchObject({ name: 'My meet', delegateTo: 'x/core', customSSE: true, category: 'video', pages: core.pages });
		expect(config.options).toEqual(core.options);
		expect(isCore(core)).toBe(true);
		expect(isCore(config)).toBe(false);
	});

	it('changes an option of the core, and adds its own', () => {
		const config = inheritCoreConfig(core, {
			options: [{ key: 'language', default: 'fr' }, { key: 'extra', type: 'text', default: 'x' }]
		});
		expect(config.options).toEqual([
			{ key: 'language', type: 'select', default: 'fr' },
			{ key: 'host', type: 'text', default: '' },
			{ key: 'extra', type: 'text', default: 'x' }
		]);
		expect(core.options[0].default).toBe('en');
	});

	it('has its pages under its own name only', () => {
		expect(pageTypes('my-meet', 'view', { extendsCore: true })).toEqual(['my-meet/view']);
	});
});

describe('additional pages of the other plugins', () => {
	it('keep the short address, and are also under the name of the plugin', () => {
		expect(pageTypes('board', 'more')).toEqual(['more', 'board/more']);
	});
});
