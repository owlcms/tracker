import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Without plugins/categories.json, the sections depend on how the tracker was started.
describe('the default sections of the home page', () => {
	const before = process.cwd();
	let folder;

	beforeEach(() => {
		folder = mkdtempSync(join(tmpdir(), 'tracker-sections-'));
		process.chdir(folder);
		vi.resetModules();
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		process.chdir(before);
		rmSync(folder, { recursive: true, force: true });
	});

	async function sections(builtIn) {
		vi.stubEnv('TRACKER_BUILTIN', builtIn);
		const { loadLandingPageCategories } = await import('../../src/lib/server/landing-page-categories.js');
		const plugins = ['jury', 'checkpoints', 'standard', 'my-boards'].map((category) => ({ category }));
		return loadLandingPageCategories(plugins).map((section) => section.category);
	}

	it('start with what owlcms does not have, in the built-in tracker', async () => {
		expect(await sections('true')).toEqual([
			'documents', 'video', 'jury', 'team', 'standard', 'attempt-information', 'checkpoints', 'remote-control', 'my-boards'
		]);
	});

	it('start with the scoreboards, without jury and checkpoints, in a separate tracker', async () => {
		expect(await sections('')).toEqual([
			'standard', 'team', 'attempt-information', 'documents', 'video', 'remote-control', 'my-boards'
		]);
	});
});
