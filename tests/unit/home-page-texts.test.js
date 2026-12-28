import { readFileSync } from 'fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { competitionHub } from '../../src/lib/server/competition-hub.js';
import { TRANSLATIONS_WAIT_MS, cardTexts, homePageLanguage, homePageState, homeTexts, matchLanguage, pageLanguages, translatedSections, waitingMessage } from '../../src/lib/server/home-page-texts.js';
import { getScoreboardData } from '../../src/lib/server/standard-scoreboard-helpers.js';
import { keepWhileWaiting } from '../../src/lib/home-page-data.js';
import { CATEGORY_TEXTS, HOME_TEXTS, OWLCMS_TEXTS, WAITING_KEY, cardKeys, fillText } from '../../src/lib/home-texts.js';
import { byKey, parseCsv, rowsToTranslate } from '../../scripts/translations.js';

const FIELDS = ['translations', 'translationsReady', 'databaseState', 'lastDatabaseLoad'];

describe('the texts of the home page', () => {
	let before;

	beforeEach(() => {
		before = Object.fromEntries(FIELDS.map((field) => [field, competitionHub[field]]));
		Object.assign(competitionHub, { translations: {}, translationsReady: false, databaseState: null, lastDatabaseLoad: 0 });
	});

	afterEach(() => Object.assign(competitionHub, before));

	const received = (translations) => { competitionHub.translations = translations; };

	it('are in the language of the address, then the last choice, then the browser, then English', () => {
		const available = ['en', 'fr', 'fr_CA', 'no', 'zh_HANT'];
		const choices = { requested: 'fr-CA', saved: 'no', acceptLanguage: 'zh-TW,en;q=0.5' };
		expect(homePageLanguage(choices, available)).toBe('fr_CA');
		expect(homePageLanguage({ ...choices, requested: 'xx' }, available)).toBe('no');
		expect(homePageLanguage({ acceptLanguage: 'xx,en;q=0.3,nb-NO;q=0.8' }, available)).toBe('no');
		expect(homePageLanguage({ acceptLanguage: 'zh-TW' }, available)).toBe('zh_HANT');
		expect(homePageLanguage({}, available)).toBe('en');
		expect(homePageLanguage({ installed: 'fr_CA', acceptLanguage: 'en' }, available)).toBe('fr_CA');
		expect(homePageLanguage({ saved: 'no', installed: 'fr_CA', acceptLanguage: 'en' }, available)).toBe('no');
		expect(matchLanguage('fr_BE', available)).toBe('fr');
	});

	it('have the waiting message in the language of the browser before OWLCMS connects', () => {
		expect(homePageState()).toEqual({ ready: false });
		const language = homePageLanguage({ acceptLanguage: 'de-AT' });
		expect(language).toBe('de');
		expect(homeTexts(language)[WAITING_KEY]).toBe('Warte auf Daten...');
	});

	it('do not offer the column of line numbers as a language', () => {
		received({ en: {}, fr: {}, ia: { 'Tracker.LocaleName': '1394' } });
		expect(pageLanguages()).toEqual(['en', 'fr']);
	});

	it('have one waiting message for all the pages, before and after the translations arrive', () => {
		expect(waitingMessage('fr_CA')).toBe('En attente des données...');
		expect(waitingMessage(undefined)).toBe(OWLCMS_TEXTS[WAITING_KEY]);
		expect(getScoreboardData('lifting-order', 'A', { language: 'fr' })).toMatchObject({ status: 'waiting', message: 'En attente des données...' });
		received({ en: {}, fr: { [WAITING_KEY]: 'En attente' } });
		expect(waitingMessage('fr')).toBe('En attente');
	});

	it('are in English where a translation is missing', () => {
		received({ en: {}, fr: { 'Tracker.Home.Open': 'Ouvrir' } });
		expect(homeTexts('fr')['Tracker.Home.Open']).toBe('Ouvrir');
		expect(homeTexts('fr')['Tracker.Home.New']).toBe('New');
	});

	it('translate a card, unless the user has changed its text', () => {
		received({ fr: { 'Tracker.Card.medal-count.name': 'Nombre de médailles', 'Tracker.Card.medal-count.description': 'À prévoir', Rank: 'Rang' } });
		const standard = { name: 'Medal Count', description: 'Needed' };
		expect(cardTexts('medal-count', standard, standard, 'fr')).toEqual({ name: 'Nombre de médailles', description: 'À prévoir' });
		expect(cardTexts('medal-count', { ...standard, name: 'Podium' }, standard, 'fr')).toEqual({ name: 'Podium', description: 'À prévoir' });
		expect(cardTexts('my-board', { name: 'My Board', description: 'Mine' }, null, 'fr')).toEqual({ name: 'My Board', description: 'Mine' });
		expect(cardTexts('my-board', { name: 'Ranks', nameKey: 'Rank', description: 'Mine' }, null, 'fr').name).toBe('Rang');
	});

	it('translate the sections, unless the user has chosen the title', () => {
		received({ fr: { 'Documents.Title': 'Documents FR', Jury: 'Jury FR' } });
		expect(translatedSections([
			{ category: 'documents', title: 'Documents' }, { category: 'jury', title: 'Our Jury' }, { category: 'mine', title: 'Mine' }
		], 'fr').map(({ title }) => title)).toEqual(['Documents FR', 'Our Jury', 'Mine']);
	});

	it('are shown when the translations are there, or do not come', () => {
		competitionHub.databaseState = { athletes: [] };
		competitionHub.lastDatabaseLoad = 1000;
		expect(homePageState(4000)).toEqual({ ready: false, retryIn: TRANSLATIONS_WAIT_MS - 3000 });
		expect(homePageState(1000 + TRANSLATIONS_WAIT_MS)).toEqual({ ready: true });
		competitionHub.translationsReady = true;
		expect(homePageState(4000)).toEqual({ ready: true });
	});
});

describe('a home page that is open when OWLCMS is disconnected', () => {
	const option = (values, value) => ({ key: 'language', options: values, default: value });
	const card = (name, options) => ({ type: 'rankings', name, description: name, options, config: { options } });
	const shown = { ready: true, language: 'fr', fops: ['A'], texts: { a: 'b' }, scoreboards: [card('Classement', [option(['en', 'fr'], 'en')])] };
	const waiting = { ready: false, language: 'en', fops: [], texts: {}, dropinProblems: ['new'], scoreboards: [card('Rankings', [option(['en'], 'fr')])] };

	it('keeps its texts, platforms and languages, with the options that were saved', () => {
		const kept = keepWhileWaiting(shown, waiting);
		expect(kept).toMatchObject({ ready: true, language: 'fr', fops: ['A'], texts: { a: 'b' }, dropinProblems: ['new'] });
		expect(kept.scoreboards[0]).toMatchObject({ name: 'Classement', options: [option(['en', 'fr'], 'fr')], config: { options: [option(['en', 'fr'], 'fr')] } });
	});

	it('takes the new data when OWLCMS is back, and a page that had nothing waits', () => {
		const back = { ...waiting, ready: true };
		expect(keepWhileWaiting(shown, back)).toBe(back);
		expect(keepWhileWaiting(waiting, waiting)).toBe(waiting);
	});
});

describe('the home page and its texts', () => {
	it('has an English text for each key it uses', () => {
		const files = ['routes/+page.svelte', 'lib/components/UploadList.svelte', 'lib/components/OrderedList.svelte'];
		const pages = files.map((file) => readFileSync(new URL(`../../src/${file}`, import.meta.url), 'utf8')).join('\n');
		const used = Array.from(pages.matchAll(/\bt\('([^']+)'/g), ([, key]) => key);
		expect(used.length).toBeGreaterThan(20);
		expect(used.filter((key) => !(key in HOME_TEXTS) && !(key in OWLCMS_TEXTS))).toEqual([]);
		expect(Object.keys(HOME_TEXTS).filter((key) => !used.includes(key))).toEqual([]);
	});

	it('uses the key of the card for the checkpoints section', () => {
		expect(CATEGORY_TEXTS.checkpoints.key).toBe(cardKeys('checkpoints').name);
		expect(fillText('{0} of {1}, {0}', 'a', 0)).toBe('a of 0, a');
	});
});

describe('npm run translations', () => {
	const sheet = byKey(parseCsv('key,en,fr\nsame,Same,Pareil\nchanged,"Old, ""quoted""",Vieux\nother,Other,Autre\n'));

	it('lists what is missing or different, and keeps the translations already written', () => {
		expect(sheet.get('changed')).toEqual({ en: 'Old, "quoted"', fr: 'Vieux' });
		const drafts = new Map([['new', { en: 'New', fr: 'Nouveau' }]]);
		const rows = rowsToTranslate(new Map([['same', 'Same'], ['changed', 'Changed'], ['new', 'New'], ['empty', 'Empty']]), sheet, drafts);
		expect(Array.from(rows)).toEqual([
			['changed', { en: 'Changed', fr: 'Vieux' }],
			['new', { en: 'New', fr: 'Nouveau' }],
			['empty', { en: 'Empty' }]
		]);
	});
});
