import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSON5 from 'json5';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { protectStoredSecrets, revealSecretDefault } from '../src/lib/server/override-secrets.js';
import { isEncrypted } from '../src/lib/server/secret-store.js';
import { readSettings, settingsContent } from '../src/lib/server/settings-format.js';

const declared = [
	{ key: 'language', type: 'text', default: 'en' },
	{ key: 'camera', type: 'text', default: '', perPlatform: true },
	{ key: 'mode', type: 'select', default: 'operator', perPlatform: true },
	{ key: 'pin', type: 'password', default: '', perPlatform: true }
];

// the same settings, as Tracker 3.6.0 wrote them and as they are written now
const OLD = {
	name: 'Cup',
	options: [
		{ key: 'language', default: 'fr' },
		{ key: 'camera', default: '', platforms: { B: '', A: 'C2' } },
		{ key: 'mode', platforms: { A: 'operator', B: 'auto' } }
	]
};
const NEW = {
	name: 'Cup',
	options: [
		{ key: 'language', default: 'fr' },
		{ key: 'camera', default: '', perPlatform: true },
		{ key: 'mode', default: 'operator', perPlatform: true },
		{ key: 'pin', default: '', perPlatform: true }
	],
	platforms: { A: { camera: 'C2' }, B: { mode: 'auto' } }
};
const written = (content, fops) => settingsContent(readSettings(content), declared, fops);

describe('the format of the saved settings', () => {
	it('reads the values of the platforms in both formats', () => {
		expect(readSettings(OLD)).toEqual({ settings: { name: 'Cup' }, options: OLD.options, platforms: ['A', 'B'] });
		expect(readSettings(NEW)).toEqual({
			settings: { name: 'Cup' },
			options: [
				{ key: 'language', default: 'fr' },
				{ key: 'camera', default: '', platforms: { A: 'C2' } },
				{ key: 'mode', default: 'operator', platforms: { B: 'auto' } },
				{ key: 'pin', default: '' }
			],
			platforms: ['A', 'B']
		});
	});

	it('has a section for each platform of OWLCMS, empty when nothing is different there', () => {
		expect(written(NEW, ['A', 'B', 'C']).platforms).toEqual({ ...NEW.platforms, C: {} });
		expect(readSettings(written(NEW, ['A', 'B', 'C'])).platforms).toEqual(['A', 'B', 'C']);
	});

	it('leaves out a platform that is no longer in OWLCMS only when it has nothing', () => {
		const saved = { ...NEW, platforms: { ...NEW.platforms, C: {} } };
		expect(written(saved, ['A']).platforms).toEqual(NEW.platforms);
	});

	it('keeps the sections as they are when the platforms of OWLCMS are not known', () => {
		const saved = { ...NEW, platforms: { ...NEW.platforms, C: {} } };
		expect(written(saved)).toEqual(saved);
	});

	it('writes only the current format: an old file is converted, and a current one stays the same', () => {
		expect(written(OLD)).toEqual(NEW);
		expect(written(NEW)).toEqual(NEW);
	});

	it('uses the section when a file edited by hand has both', () => {
		const both = { options: [{ key: 'camera', default: '', platforms: { A: 'C2', B: 'C3' } }], platforms: { A: { camera: 'C9' } } };
		expect(written(both).platforms).toEqual({ A: { camera: 'C9' }, B: { camera: 'C3' } });
	});

	it('keeps a text that was emptied when its default is not empty', () => {
		const emptied = { options: [{ key: 'camera', default: 'C1', perPlatform: true }], platforms: { A: { camera: '' } } };
		expect(written(emptied).platforms).toEqual({ A: { camera: '' } });
	});

	it('keeps a password that cannot be read on this computer', () => {
		const unreadable = 'enc:v1:00000000:AAAA';
		const { platforms } = written({ options: [{ key: 'pin', default: '', platforms: { A: unreadable, B: '' } }] });
		expect(platforms).toEqual({ A: { pin: unreadable }, B: {} });
	});

	it('has no platforms when the plugin has no option for them, or when there are none', () => {
		expect(settingsContent({ options: [{ key: 'language', default: 'fr' }] }, [declared[0]], ['A'])).toEqual({ options: [{ key: 'language', default: 'fr' }] });
		expect(written(null)).not.toHaveProperty('platforms');
	});
});

describe('passwords typed in the file', () => {
	const home = mkdtempSync(join(tmpdir(), 'tracker-settings-'));
	afterEach(() => {
		vi.unstubAllEnvs();
		rmSync(home, { recursive: true, force: true });
	});

	it('are encrypted, also in the section of a platform', () => {
		vi.stubEnv('HOME', home);
		vi.stubEnv('USERPROFILE', home);
		const path = join(home, 'config-override.json5');
		const content = { options: [{ key: 'language', default: 'fr' }], platforms: { A: { pin: '1234', camera: 'C2' } } };
		writeFileSync(path, JSON.stringify(content));

		protectStoredSecrets({ path, config: content }, { options: declared });

		const { platforms } = JSON5.parse(readFileSync(path, 'utf8'));
		expect(platforms.A.camera).toBe('C2');
		expect(isEncrypted(platforms.A.pin)).toBe(true);
		expect(revealSecretDefault('pin', platforms.A.pin)).toBe('1234');
	});
});
