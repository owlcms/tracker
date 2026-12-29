import { execFileSync } from 'node:child_process';
import { cpSync, globSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';

// The plugins of the plugins folder import the server files from build/lib, a copy that Node loads without Vite.

const tracker = realpathSync(mkdtempSync(join(tmpdir(), 'tracker-runtime-')));
beforeAll(() => {
	cpSync('src/lib', join(tracker, 'src/lib'), { recursive: true });
	cpSync('package.json', join(tracker, 'package.json'));
	symlinkSync(resolve('node_modules'), join(tracker, 'node_modules'), 'junction');
	mkdirSync(join(tracker, 'static'));
	execFileSync(process.execPath, [resolve('scripts/copy-runtime-server-files.js')], { cwd: tracker });
});
afterAll(() => rmSync(tracker, { recursive: true, force: true }));

it('all the server files used by the standard plugins can be loaded by Node, for the copies of these plugins', () => {
	const sources = globSync('src/plugins/**/*.js').filter((file) => !/[\\/](tests|custom|OBS|books)[\\/]/.test(file));
	const names = new Set(sources.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/from\s+['"]\$lib\/(server\/[^'"]+?)(?:\.js)?['"]/g)].map(([, name]) => name)));
	expect(names).toContain('server/standard-scoreboard-helpers');
	const script = `
		const failed = [];
		for (const name of ${JSON.stringify([...names])}) await import('./build/lib/' + name + '.js').catch((error) => failed.push(name + ': ' + error.message));
		console.log('failed=' + JSON.stringify(failed));
		process.exit(0);`;
	const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: tracker, encoding: 'utf8' });
	expect(JSON.parse(output.match(/^failed=(.*)$/m)[1])).toEqual([]);
});
