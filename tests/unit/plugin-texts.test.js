import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mapDialogTexts, translateEnglish } from '../../src/lib/option-texts.js';
import { MESSAGE_TEXTS, messageText } from '../../src/lib/message-texts.js';
import { textDirection, readingOrder } from '../../src/lib/home-texts.js';
import { addDialogTexts } from '../../scripts/translations.js';

const hub = vi.hoisted(() => ({ texts: {} }));
vi.mock('$lib/server/competition-hub.js', () => ({
	competitionHub: { getTranslations: ({ locale }) => hub.texts[locale] || hub.texts.en || {}, getAvailableLocales: () => Object.keys(hub.texts) }
}));
vi.mock('../../src/lib/server/competition-hub.js', () => ({
	competitionHub: { getTranslations: ({ locale }) => hub.texts[locale] || hub.texts.en || {}, getAvailableLocales: () => Object.keys(hub.texts) }
}));
const { pageTexts, translatedDialog, translatedResult } = await import('../../src/lib/server/plugin-texts.js');
const { readPluginTranslations, textsFor, translationFiles } = await import('../../src/lib/server/plugin-translations.js');

beforeEach(() => {
	hub.texts = {
		en: { Save: 'Save', Platform: 'Platform', 'Tracker.Option.position': 'Position', 'Tracker.Option.logo': 'Main logo', 'Tracker.Option.x.none': 'Nothing', ...MESSAGE_TEXTS },
		fr: {
			Platform: 'Plateforme', 'Tracker.Option.position': 'Emplacement', 'Tracker.Option.logo': 'Logo principal', 'Tracker.Option.x.none': 'Rien',
			'Tracker.Message.Deleted': '{0} a été supprimé.', 'Tracker.Message.FileTooLarge': 'Maximum {1} octets : {0}', 'Tracker.Message.ReplaceFile': 'Remplacer {0} ?'
		}
	};
});

describe('the texts of the options dialogs', () => {
	const configs = import.meta.glob(['../../src/plugins/**/config.js', '../../plugins/*/**/config.js'], { eager: true, import: 'default' });
	const DISPLAYED = new Set(['label', 'description', 'groupLabel', 'title', 'question', 'uploadsLabel']);
	const TEXT_MAPS = new Set(['choiceLabels', 'modalLabels']);

	/** what is left when the displayed texts are removed: the keys, the values, the names of groups and actions... */
	function withoutTexts(value, name, atTop = true) {
		if (Array.isArray(value)) return value.map((item) => withoutTexts(item, null, false));
		if (!value || typeof value !== 'object') return value;
		return Object.fromEntries(Object.entries(value).filter(([key]) => atTop || !DISPLAYED.has(key)).filter(([key]) => key !== 'uploadsLabel')
			.map(([key, item]) => [key, TEXT_MAPS.has(key) ? Object.keys(item) : withoutTexts(item, key, false)]));
	}

	it.each(Object.entries(configs))('only what is displayed is translated: %s', (_file, config) => {
		const changed = mapDialogTexts(config, (english) => `~${english}`);
		expect(withoutTexts(changed)).toEqual(withoutTexts(config));
		for (const option of changed.options || []) if (option.label) expect(option.label).toMatch(/^~/);
	});

	it('are found by their English; a text that the user has changed stays as written', () => {
		const config = { options: [{ key: 'a', label: 'Position' }, { key: 'b', label: 'Where it goes', group: 'platform' }] };
		expect(translatedDialog(config, 'fr').options).toEqual([
			{ key: 'a', label: 'Emplacement' }, { key: 'b', label: 'Where it goes', group: 'platform', groupLabel: 'Plateforme' }
		]);
	});

	it('have the names of the options as keys, and the same key for the same English', () => {
		const texts = new Map();
		addDialogTexts(texts, 'one', { options: [{ key: 'size', label: 'Size', group: 'smhf', groupLabel: 'SMHF' }, { key: 'save', label: 'Save' }] });
		addDialogTexts(texts, 'two', { options: [{ key: 'size', label: 'Text size' }, { key: 'height', label: 'Size' }] });
		expect(Object.fromEntries(texts)).toEqual({ 'Tracker.Option.size': 'Size', 'Tracker.Option.size.two': 'Text size' });
	});
});

describe('the answers of the actions', () => {
	it('have their messages translated, with the values', () => {
		const translate = (text) => translateEnglish(text, hub.texts.en, hub.texts.fr);
		expect(translate(messageText('Deleted', 'Cup {0}'))).toBe('Cup {0} a été supprimé.');
		expect(translate(messageText('FileTooLarge', 'a.png', 5))).toBe('Maximum 5 octets : a.png');
		expect(translate('OBS said something else')).toBe('OBS said something else');
	});

	it('keep the codes, the values and the data', () => {
		const result = {
			success: false, error: 'file_exists', message: 'Position', confirmMessage: messageText('ReplaceFile', 'Main logo'),
			optionValues: { a: 'Position' },
			optionChoices: { a: [{ value: 'none', label: 'Nothing' }, { value: 'Position', label: 'Position' }] },
			uploads: { logo: { status: 'Nothing', url: '/a' } }, uploadsNote: 'Nothing'
		};
		expect(translatedResult(result, 'fr')).toEqual({
			...result, message: 'Emplacement', confirmMessage: 'Remplacer Logo principal ?',
			optionChoices: { a: [{ value: 'none', label: 'Rien' }, { value: 'Position', label: 'Position' }] },
			uploads: { logo: { status: 'Rien', url: '/a' } }, uploadsNote: 'Rien'
		});
		expect(translatedResult(result, null)).toBe(result);
	});
});

describe('the translations.xlsx of a plugin', () => {
	const top = mkdtempSync(join(tmpdir(), 'tracker-translations-'));
	const folder = join(top, 'books/results');
	mkdirSync(folder, { recursive: true });
	afterAll(() => rmSync(top, { recursive: true, force: true }));

	async function write(file, rows) {
		const workbook = new ExcelJS.Workbook();
		workbook.addWorksheet('translations').addRows(rows);
		await workbook.xlsx.writeFile(file);
	}

	it('is shared by the plugins of a folder, and the file of a plugin comes first', async () => {
		vi.spyOn(process, 'cwd').mockReturnValue(top);
		const plugins = join(top, 'plugins');
		mkdirSync(join(plugins, 'books/results'), { recursive: true });
		await write(join(plugins, 'books/translations.xlsx'), [['key', 'en', 'fr', 'fr_CA'], ['a', 'A', 'A-fr', 'A-ca'], ['b', 'B', 'B-fr', null]]);
		await write(join(plugins, 'books/results/translations.xlsx'), [['key', 'fr'], ['b', 'own']]);
		expect(translationFiles(join(plugins, 'books/results'), plugins)).toHaveLength(2);
		const translations = await readPluginTranslations(join(plugins, 'books/results'));
		vi.restoreAllMocks();
		expect(textsFor(translations, 'fr')).toEqual({ a: 'A-fr', b: 'own' });
		expect(textsFor(translations, 'fr-CA')).toEqual({ a: 'A-ca', b: 'own' });
		expect(textsFor(translations, 'es')).toEqual({});
	});

	it('is used before OWLCMS, which has the common words', () => {
		const instance = { translations: { en: { title: 'Title' }, fr: { title: 'Titre' } } };
		expect(pageTexts({ title: 'Title', place: 'Platform', other: 'Other' }, 'fr', instance)).toEqual({ title: 'Titre', place: 'Plateforme', other: 'Other' });
		expect(pageTexts({ title: 'Title' }, 'fr')).toEqual({ title: 'Title' });
	});

	it('is not needed', async () => {
		expect(await readPluginTranslations('')).toBeNull();
		expect(await readPluginTranslations(folder)).toBeNull();
	});
});

describe('right-to-left languages', () => {
	it('have pages from right to left', () => {
		for (const language of ['ar', 'he', 'he-IL', 'ar_EG']) expect(textDirection(language)).toBe('rtl');
		for (const language of ['en', 'fr_CA', 'hy', 'el', undefined]) expect(textDirection(language)).toBe('ltr');
	});
});

describe('an English sentence on a page written from right to left', () => {
	it('keeps its period at the end', () => {
		expect(readingOrder('Shows the medals.', 'he')).toBe('\u2066Shows the medals.\u2069');
		expect(readingOrder('Name:', 'ar_EG')).toBe('\u2066Name:\u2069');
	});
	it('leaves the other texts as they are', () => {
		expect(readingOrder('Shows the medals.', 'fr')).toBe('Shows the medals.');
		expect(readingOrder('Our Club', 'he')).toBe('Our Club');
		expect(readingOrder('OWLCMS דחה את הגישה.', 'he')).toBe('OWLCMS דחה את הגישה.');
		expect(readingOrder(undefined, 'he')).toBeUndefined();
	});
});
