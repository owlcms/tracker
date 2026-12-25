import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { localSources } from '../../scripts/package-shared.js';

const dir = mkdtempSync(join(tmpdir(), 'tracker-source-'));
const write = (name, text) => writeFileSync(join(dir, name), text);
execFileSync('git', ['init', '-q'], { cwd: dir });
write('.gitignore', 'made.js\n');
write('a.js', 'one');
write('b.js', 'one');
const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t', ...args], { cwd: dir });
git('add', '.');
git('commit', '-qm', 'first');

afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('sees changed, added and removed source files, and nothing else', () => {
	const seen = [localSources({ it: dir }).fingerprint];
	const changed = () => {
		seen.push(localSources({ it: dir }).fingerprint);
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

it('gives the last commit that matters, and tells when files are not committed', () => {
	expect(localSources({ it: dir }).it).toMatch(/^[0-9a-f]{10}\+changes$/);
	git('add', '.');
	git('commit', '-qm', 'second');
	const { it: commit } = localSources({ it: dir });
	expect(commit).toMatch(/^[0-9a-f]{10}$/);
	write('notes.md', 'more documentation');
	expect(localSources({ it: dir }).it).toBe(commit);
	git('add', '.');
	git('commit', '-qm', 'documentation');
	expect(localSources({ it: dir }).it).toBe(commit);
});
