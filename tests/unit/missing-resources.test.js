import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { competitionHub } from '../../src/lib/server/competition-hub.js';
import { scoreboardRegistry } from '../../src/lib/server/scoreboard-registry.js';

// OWLCMS did not send the pictures in time.
describe('a page whose required files do not arrive', () => {
	const dataHelper = vi.fn(() => ({ status: 'ready' }));

	beforeEach(() => {
		vi.spyOn(competitionHub, 'ensurePluginPreconditions').mockResolvedValue(false);
		vi.spyOn(competitionHub, 'checkPluginPreconditions').mockReturnValue(['pictures_zip']);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		dataHelper.mockClear();
	});

	function process(category) {
		vi.spyOn(scoreboardRegistry, 'getScoreboard').mockReturnValue({
			config: { category, requires: ['pictures_zip'] },
			dataHelper
		});
		return scoreboardRegistry.processData('sample', '*');
	}

	it('is produced without them when it is a document', async () => {
		expect(await process('documents')).toEqual({ status: 'ready' });
		expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('pictures_zip'));
	});

	it('keeps waiting when it is a scoreboard', async () => {
		expect((await process('team')).status).toBe('waiting');
		expect(dataHelper).not.toHaveBeenCalled();
	});
});
