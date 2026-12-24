// Builds what the pages of the drop-in plugins share, in static/plugin-runtime: one Svelte, and the client part of $lib.
// The names are fixed, because the drop-ins are prepared on the user's computer. See specifications/sidecar/sidecar.md.
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { readdirSync } from 'fs';
import path from 'path';

const SVELTE_MODULES = [
	'svelte', 'svelte/store', 'svelte/transition', 'svelte/animate', 'svelte/easing', 'svelte/motion', 'svelte/reactivity',
	'svelte/internal/client', 'svelte/internal/disclose-version', 'svelte/internal/flags/legacy'
];
// components of the tracker's own pages, which use the server's state
const NOT_SHARED = ['SystemStatus.svelte', 'DropinPage.svelte'];

const input = { host: 'src/plugin-runtime/host.js', 'app/stores': 'src/plugin-runtime/app-stores.js', 'app/environment': 'src/plugin-runtime/app-environment.js' };
for (const name of SVELTE_MODULES) input[name] = name;
for (const file of readdirSync('src/lib')) {
	if (file.endsWith('.js')) input[`lib/${file.slice(0, -3)}`] = `src/lib/${file}`;
}
for (const file of readdirSync('src/lib/components')) {
	if (file.endsWith('.svelte') && !NOT_SHARED.includes(file)) input[`lib/components/${file}`] = `src/lib/components/${file}`;
}

export default defineConfig({
	configFile: false,
	publicDir: false,
	logLevel: 'warn',
	plugins: [svelte({ configFile: false, compilerOptions: { css: 'injected' }, emitCss: false, onwarn: () => {} })],
	resolve: {
		conditions: ['browser', 'module', 'import', 'default'],
		alias: {
			'$app/stores': path.resolve('src/plugin-runtime/app-stores.js'),
			'$app/environment': path.resolve('src/plugin-runtime/app-environment.js'),
			$lib: path.resolve('src/lib')
		}
	},
	build: {
		outDir: 'static/plugin-runtime',
		emptyOutDir: true,
		target: 'es2022',
		modulePreload: false,
		rollupOptions: {
			input,
			preserveEntrySignatures: 'strict',
			output: { format: 'es', entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' }
		}
	}
});
