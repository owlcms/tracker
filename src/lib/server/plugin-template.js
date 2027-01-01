/**
 * The template/ folder of a plugin: the files that its new instances start with.
 *
 * That of a plugin of the plugins folder is read there. Those of the plugins built in the tracker are assets of the build: in
 * development their address is that of the source (/src/plugins/...), and in production that of a file copied to build/client
 * (/_app/immutable/assets/..., see assetsInlineLimit in vite.config.js).
 */

import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { bundledFile } from './bundled-file.js';
import { isFileName } from './plugin-files.js';
import { filesIn } from './plugin-instances.js';

const bundled = import.meta.glob('../../plugins/**/template/*', { query: '?url', import: 'default', eager: true });

/**
 * @param {string} pluginPath the path of a plugin of the build, such as documents/credentials
 * @param {string} [pluginFolder] the folder in plugins/ of a plugin that is there. Its template is used first.
 * @returns {Array<{ name: string, content: Buffer }>}
 */
export function templateFiles(pluginPath, pluginFolder = '') {
	const own = pluginFolder ? filesIn(join(pluginFolder, 'template')) : [];
	if (own.length > 0) return own;
	const folder = `../../plugins/${pluginPath}/template/`;
	return Object.entries(bundled).filter(([path]) => path.startsWith(folder) && isFileName(basename(path)))
		.map(([path, url]) => ({ name: basename(path), content: readFileSync(bundledFile(url)) }));
}
