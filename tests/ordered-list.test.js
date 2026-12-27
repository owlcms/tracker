import { describe, expect, it } from 'vitest';
import { moveOrderedItem, parseOrderedList } from '../src/lib/ordered-list.js';
import { returnedOptionValues } from '../src/lib/plugin-upload.js';
import { savedOptionEntries } from '../src/lib/server/override-secrets.js';
import { buildOptions } from '../src/lib/server/build-options.js';

describe('ordered list options', () => {
	it('preserves order, duplicate names, commas and empty lists through option storage and URLs', () => {
		const items = ['two,three.mp4', 'one.mp4', 'two,three.mp4'];
		const value = JSON.stringify(items);
		const definitions = [{ key: 'videos', type: 'ordered-list', default: '[]' }];
		expect(parseOrderedList(value)).toEqual(items);
		expect(returnedOptionValues(definitions, { videos: value })).toEqual({ videos: value });
		const { payload } = savedOptionEntries(definitions, new Map(), { videos: value });
		expect(payload.options[0].default).toBe(value);
		const url = new URL('http://tracker.test/');
		url.searchParams.set('videos', value);
		expect(buildOptions({ scoreboard: { config: { options: definitions } }, url }).videos).toBe(value);
		expect(parseOrderedList('[]')).toEqual([]);
	});

	it('moves one entry at a time without mutating the original', () => {
		const original = ['a', 'b', 'a'];
		expect(moveOrderedItem(original, 1, -1)).toEqual(['b', 'a', 'a']);
		expect(moveOrderedItem(original, 0, -1)).toEqual(original);
		expect(original).toEqual(['a', 'b', 'a']);
	});

	it('saves and clears per-platform lists independently', () => {
		const definitions = [{ key: 'videos', type: 'ordered-list', default: '[]', perPlatform: true }];
		const stored = new Map([['videos', { key: 'videos', platforms: { B: '["other.mp4"]' } }]]);
		const { payload } = savedOptionEntries(definitions, stored, { videos: '[]' }, 'A');
		expect(payload.options[0].platforms).toEqual({ A: '[]', B: '["other.mp4"]' });
		const config = { options: [{ ...definitions[0], ...payload.options[0] }] };
		expect(buildOptions({ scoreboard: { config }, url: new URL('http://tracker.test/?fop=A') }).videos).toBe('[]');
		expect(buildOptions({ scoreboard: { config }, url: new URL('http://tracker.test/?fop=B') }).videos).toBe('["other.mp4"]');
	});

	it('rejects invalid serialized values', () => {
		for (const value of ['', '{}', '["", 1]', 'null']) expect(() => parseOrderedList(value)).toThrow();
	});
});
