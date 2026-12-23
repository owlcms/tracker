import { beforeAll, describe, expect, it } from 'vitest';
import { scoreboardRegistry } from '../../src/lib/server/scoreboard-registry.js';

describe('additional pages that have the same key in two plugins', () => {
	beforeAll(async () => {
		await scoreboardRegistry.initialize();
		// as for an extension, which inherits the pages of its base plugin
		await scoreboardRegistry.registerScoreboard('teams/team-scoreboard', 'my-teams');
	});

	it.each(['team-scoreboard', 'my-teams'])('are reached by the name of the plugin: %s', (type) => {
		const page = scoreboardRegistry.getScoreboard(`${type}--team-export`);
		expect(page.parentType).toBe(type);
		expect(page.isSubPage).toBe(true);
		expect(page.config.pageComponent).toBe('page-export.svelte');
	});

	it('share the short address, which goes to the last one registered', () => {
		expect(scoreboardRegistry.getScoreboard('team-export').parentType).toBe('my-teams');
	});
});
