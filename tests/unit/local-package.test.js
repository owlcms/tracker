import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { localSourceFingerprint } from '../../scripts/package-shared.js';

const dir = mkdtempSync(join(tmpdir(), 'tracker-source-'));
const write = (name, text) => writeFileSync(join(dir, name), text);
execFileSync('git', ['init', '-q'], { cwd: dir });
write('.gitignore', 'made.js\n');
write('a.js', 'one');
write('b.js', 'one');

afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('sees changed, added and removed source files, and nothing else', () => {
	const seen = [localSourceFingerprint([dir])];
	const changed = () => {
		seen.push(localSourceFingerprint([dir]));
		return seen.at(-1) !== seen.at(-2);
	};
	expect(changed()).toBe(false);
	write('made.js', 'made by the development server');
	write('notes.md', 'documentation');
	write('a.js', 'one');
	expect(changed()).toBe(false);
	write('a.js', 'other text');
	expect(changed()).toBe(true);
	write('c.js', 'one');
	expect(changed()).toBe(true);
	rmSync(join(dir, 'b.js'));
	expect(changed()).toBe(true);
});
