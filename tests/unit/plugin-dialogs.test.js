import { describe, expect, it } from 'vitest';
import { defaultOf, emptyDialogReason, hasPlatformSettings, optionsInDialog, platformsToOpen, removedPlatforms } from '../../src/lib/plugin-instances.js';

const logo = { key: 'logo' };
const camera = { key: 'camera', perPlatform: true };
const fops = ['A', 'B'];

describe('the settings dialogs of a plugin', () => {
	it.each([['with instances', 'my-plugin'], ['without instances', null]])('%s: only the perPlatform options are in the dialog of a platform', (_, instanceOf) => {
		const scoreboard = { instanceOf, fopRequired: true, options: [logo, camera] };
		expect(hasPlatformSettings(scoreboard)).toBe(true);
		expect(optionsInDialog(scoreboard)).toEqual([logo]);
		expect(optionsInDialog(scoreboard, 'A')).toEqual([camera]);
	});

	it.each([['with instances', 'my-plugin'], ['without instances', null]])('%s: no dialog for a platform when no option is perPlatform', (_, instanceOf) => {
		const scoreboard = { instanceOf, options: [logo] };
		expect(hasPlatformSettings(scoreboard)).toBe(false);
		expect(optionsInDialog(scoreboard)).toEqual([logo]);
	});

	it.each([[{ fopRequired: false }], [{ standalone: true }]])('a plugin that does not use the platforms has all its options in one dialog: %o', (config) => {
		const scoreboard = { ...config, options: [logo, camera] };
		expect(hasPlatformSettings(scoreboard)).toBe(false);
		expect(optionsInDialog(scoreboard)).toEqual([logo, camera]);
		expect(platformsToOpen(scoreboard, '', fops)).toEqual(['']);
	});

	it.each([
		['only hidden options', { options: [{ key: 'own', hidden: true }] }, 'managedByPlugin'],
		['no options', { options: [] }, 'noSettings'],
		['options not declared', {}, 'noSettings'],
		['an option to show', { options: [{ key: 'own', hidden: true }, logo] }, ''],
		['files to upload', { options: [], config: { uploads: [{ key: 'logo' }] } }, ''],
		['hidden options and files to upload', { options: [{ key: 'own', hidden: true }], config: { uploads: [{ key: 'logo' }] } }, ''],
		['options that are all perPlatform', { options: [camera] }, '']
	])('what the dialog says without any field: %s', (_, scoreboard, reason) => {
		expect(emptyDialogReason(scoreboard)).toBe(reason);
	});

	it('the dialog of a platform says when its own options are all hidden', () => {
		const scoreboard = { options: [logo, { ...camera, hidden: true }] };
		expect(emptyDialogReason(scoreboard, 'A')).toBe('managedByPlugin');
		expect(emptyDialogReason(scoreboard)).toBe('');
	});

	it('the platforms that only the settings have are shown, once those of OWLCMS are known', () => {
		const scoreboard = { options: [logo, camera], config: { savedPlatforms: ['A', 'C'] } };
		expect(removedPlatforms(scoreboard, fops)).toEqual(['C']);
		expect(removedPlatforms(scoreboard, null)).toEqual([]);
		expect(removedPlatforms({ ...scoreboard, fopRequired: false }, fops)).toEqual([]);
		expect(removedPlatforms({ options: [camera], config: {} }, fops)).toEqual([]);
	});

	it('Reset gives the default of each type of option', () => {
		expect([{ default: 'operator' }, { type: 'boolean' }, { type: 'text' }].map(defaultOf)).toEqual(['operator', false, '']);
	});

	it('the dialog of a plugin opens the page of each platform, and that of a platform only its own', () => {
		expect(platformsToOpen({ fopRequired: true }, '', fops)).toEqual(fops);
		expect(platformsToOpen({ fopRequired: true }, 'B', fops)).toEqual(['B']);
		expect(platformsToOpen({ fopRequired: 'optional' }, '', fops)).toEqual(['A', 'B', '']);
		expect(platformsToOpen({ fopRequired: true }, '', [])).toEqual([]);
	});
});
