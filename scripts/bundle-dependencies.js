/**
 * Replaces the node_modules of a package by a small one: each library that the tracker loads is bundled, with what it needs,
 * in a few files. The libraries keep their names, so that the tracker and the plugins import them as usual.
 */

import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { build } from 'esbuild';

// already in the build, for the browsers
const CLIENT_ONLY = ['gsap', 'pagedjs'];

// what can be imported besides the library itself. svelte: what its compiler puts in the pages, and what pages can use
const SUBPATHS = {
	'@owlcms/tracker-core': ['websocket', 'utils', 'scoring'],
	svelte: ['compiler', 'store', 'server', 'internal/server', 'internal/disclose-version', 'internal/flags/legacy',
		'legacy', 'reactivity', 'easing', 'motion', 'transition', 'animate']
};

/** The licenses of all the libraries that have files in the bundles, or in the build. */
function licenses(modules, inputs) {
	const folders = new Set(CLIENT_ONLY.map((name) => path.join(modules, name)));
	for (const input of inputs) {
		const match = path.resolve(input).match(/^(.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/);
		if (match) folders.add(match[1]);
	}
	return [...folders].filter((folder) => fs.existsSync(path.join(folder, 'package.json'))).sort().map((folder) => {
		const { name, version, license } = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
		const texts = fs.readdirSync(folder).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file) && fs.statSync(path.join(folder, file)).isFile());
		return [`${name} ${version} (${license?.type ?? license ?? 'see below'})`, ...texts.map((file) => fs.readFileSync(path.join(folder, file), 'utf8').trim())].join('\n\n');
	}).join(`\n\n${'-'.repeat(80)}\n\n`);
}

/**
 * @param {string} packageDir - has the package.json and the complete node_modules
 * @param {string[]} names - the libraries to keep
 */
export async function bundleDependencies(packageDir, names) {
	const root = path.resolve(packageDir);
	const modules = path.join(root, 'node_modules');
	const entriesDir = path.join(root, '.entries');
	const output = path.join(root, '.bundled');
	for (const dir of [entriesDir, output]) fs.rmSync(dir, { recursive: true, force: true });
	fs.mkdirSync(entriesDir);

	const entryPoints = {};
	let count = 0;
	for (const name of names.filter((library) => !CLIENT_ONLY.includes(library)).sort()) {
		const { version, license } = JSON.parse(fs.readFileSync(path.join(modules, name, 'package.json'), 'utf8'));
		const exports = {};
		for (const subpath of ['', ...(SUBPATHS[name] ?? [])]) {
			const address = path.posix.join(name, subpath);
			// the names are listed, because those of a CommonJS library are only known when it is loaded
			const entry = path.join(entriesDir, `${count++}.mjs`);
			fs.writeFileSync(entry, `export * as library from '${address}';\n`);
			const { library } = await import(pathToFileURL(entry).href);
			const exported = Object.keys(library).filter((key) => /^[\w$]+$/.test(key));
			fs.writeFileSync(entry, exported.length ? `export { ${exported.join(', ')} } from '${address}';\n` : `import '${address}';\n`);
			const file = subpath || 'index';
			entryPoints[`${name}/${file}`] = entry;
			exports[subpath ? `./${subpath}` : '.'] = `./${file}.js`;
		}
		fs.mkdirSync(path.join(output, name), { recursive: true });
		fs.writeFileSync(path.join(output, name, 'package.json'), `${JSON.stringify({ name, version, license, type: 'module', exports }, null, 2)}\n`);
	}

	const { metafile } = await build({
		entryPoints,
		outdir: output,
		absWorkingDir: root,
		bundle: true,
		splitting: true, // a library used by several others is there once
		format: 'esm',
		platform: 'node',
		target: 'node22',
		chunkNames: '.shared/[hash]',
		external: ['bufferutil', 'utf-8-validate'], // optional, for ws
		banner: { js: "import { createRequire as createRequireOfBundle } from 'module'; const require = createRequireOfBundle(import.meta.url);" },
		legalComments: 'none',
		metafile: true,
		logLevel: 'error'
	});
	fs.writeFileSync(path.join(output, 'LICENSES.txt'), `${licenses(modules, Object.keys(metafile.inputs).map((input) => path.join(root, input)))}\n`);

	fs.rmSync(entriesDir, { recursive: true });
	fs.rmSync(modules, { recursive: true });
	fs.renameSync(output, modules);
}
