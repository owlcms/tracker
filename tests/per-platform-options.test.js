import { describe, expect, it } from 'vitest';

import { buildOptions } from '../src/lib/server/build-options.js';
import { savedOptionEntries } from '../src/lib/server/override-secrets.js';

const declared = [
	{ key: 'language', type: 'select', default: 'en' },
	{ key: 'videoServer', type: 'text', default: '', perPlatform: true }
];

const stored = (entries) => new Map(entries.map((entry) => [entry.key, entry]));

describe('saving options per platform', () => {
	it('saves a per-platform option for that platform only, and keeps the other platforms', () => {
		const { savedKeys, payload } = savedOptionEntries(
			declared,
			stored([{ key: 'videoServer', platforms: { BLUE: 'http://10.0.0.2:8091' } }]),
			{ language: 'fr', videoServer: 'http://10.0.0.1:8091' },
			'RED'
		);
		expect(savedKeys).toEqual(['language', 'videoServer']);
		expect(payload.options).toEqual([
			{ key: 'language', default: 'fr' },
			{ key: 'videoServer', platforms: { BLUE: 'http://10.0.0.2:8091', RED: 'http://10.0.0.1:8091' } }
		]);
	});

	it('saves a per-platform option for all platforms when no platform is given', () => {
		const { payload } = savedOptionEntries(
			declared,
			stored([{ key: 'videoServer', platforms: { BLUE: 'http://10.0.0.2:8091' } }]),
			{ videoServer: 'http://10.0.0.9:8091' }
		);
		expect(payload.options).toEqual([
			{ key: 'videoServer', default: 'http://10.0.0.9:8091', platforms: { BLUE: 'http://10.0.0.2:8091' } }
		]);
	});

	it('keeps the saved options that are not supplied', () => {
		const { savedKeys, payload } = savedOptionEntries(
			declared,
			stored([{ key: 'language', default: 'fr' }]),
			{ videoServer: 'http://10.0.0.1:8091' },
			'RED'
		);
		expect(savedKeys).toEqual(['videoServer']);
		expect(payload.options).toEqual([
			{ key: 'language', default: 'fr' },
			{ key: 'videoServer', platforms: { RED: 'http://10.0.0.1:8091' } }
		]);
	});
});

describe('options of a platform', () => {
	const scoreboard = {
		type: 'stream-control',
		config: {
			options: [
				{ key: 'language', type: 'select', default: 'en' },
				{ key: 'videoServer', type: 'text', default: 'http://all:8091', perPlatform: true, platforms: { RED: 'http://red:8091' } }
			]
		}
	};
	const options = (query) => buildOptions({ scoreboard, url: new URL(`http://tracker.test/page?${query}`) });

	it('takes the value saved for the platform asked for', () => {
		expect(options('fop=RED')).toMatchObject({ fop: 'RED', language: 'en', videoServer: 'http://red:8091' });
	});

	it('takes the default for a platform with nothing saved', () => {
		expect(options('fop=BLUE').videoServer).toBe('http://all:8091');
	});

	it('lets the address of the page override the saved value', () => {
		expect(options('fop=RED&videoServer=http%3A%2F%2Fother%3A8091').videoServer).toBe('http://other:8091');
	});
});
