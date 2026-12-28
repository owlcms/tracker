import { describe, expect, it } from 'vitest';
import { buildOptions } from '../../src/lib/server/build-options.js';
import { urlName } from '../../src/lib/url-language.js';

const scoreboard = { config: { options: [{ key: 'language', type: 'select', default: 'en' }] } };
const optionsOf = (query) => buildOptions({ scoreboard, url: new URL(`http://tracker/x${query}`) });

describe('the language in an address', () => {
	it.each([
		['?lang=fr', 'fr'],
		['?language=fr', 'fr'],
		['?language=de&lang=fr', 'fr'],
		['?lang=fr&language=de', 'fr']
	])('is read from %s, under both names', (query, language) => {
		expect(optionsOf(query)).toMatchObject({ lang: language, language });
	});

	it('is the saved one when the address has none', () => {
		expect(optionsOf('?fop=A')).toEqual({ fop: 'A', language: 'en' });
	});

	it('is written as lang', () => {
		expect([urlName('language'), urlName('secondLanguage'), urlName('showRecords')]).toEqual(['lang', 'secondLanguage', 'showRecords']);
	});
});
