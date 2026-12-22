import { describe, expect, it } from 'vitest';

import { inheritCoreConfig, isHidden, pageTypes } from '../src/lib/server/plugin-delegation.js';
import { scoreboardRegistry } from '../src/lib/server/scoreboard-registry.js';

const core = {
	name: 'Core',
	hidden: true,
	customSSE: true,
	category: 'video',
	pages: [{ key: 'view', component: 'page-view.svelte' }],
	options: [
		{ key: 'language', type: 'select', default: 'en' },
		{ key: 'host', type: 'text', default: '' }
	]
};

describe('extension of a hidden core', () => {
	it('inherits everything but hidden, and keeps what it declares', () => {
		const config = inheritCoreConfig(core, { name: 'My meet', delegateTo: 'x/core' });
		expect(config).toMatchObject({ name: 'My meet', delegateTo: 'x/core', customSSE: true, category: 'video', pages: core.pages });
		expect(config.options).toEqual(core.options);
		expect(isHidden(core)).toBe(true);
		expect(isHidden(config)).toBe(false);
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
	it('keep the short address, and are also under the name of the plugin', async () => {
		expect(pageTypes('team-scoreboard', 'team-export')).toEqual(['team-export', 'team-scoreboard/team-export']);
		await scoreboardRegistry.initialize();
		for (const type of ['team-export', 'team-scoreboard/team-export']) {
			const page = scoreboardRegistry.getScoreboard(type);
			expect(page.type).toBe(type);
			expect(page.config.pageComponent).toBe('page-export.svelte');
			expect(page.parentType).toBe('team-scoreboard');
		}
	});
});
