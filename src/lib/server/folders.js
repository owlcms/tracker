/**
 * Where the files are. See specifications/sidecar/sidecar.md.
 *
 * - plugins/ belongs to the user: it is kept on updates. It is in the top folder of the tracker, or in the folder given by
 *   TRACKER_USERDIR when the tracker runs next to owlcms.
 * - cache/ belongs to the tracker: it holds what owlcms sends, and can be deleted while the tracker is stopped.
 */

import { join, resolve } from 'path';

/** The user's plugins, extensions, templates and saved settings. */
export const pluginsFolder = () => resolve(process.env.TRACKER_USERDIR || '.', 'plugins');

/** The user's folder for a plugin, given its path such as "documents/credentials". */
export const userPluginFolder = (pluginPath) => join(pluginsFolder(), pluginPath);

/** The files received from owlcms: flags, logos, pictures, mappings, GAMX tables. */
export const cacheFolder = () => resolve('cache');

/** The folders whose files are at the /local/ addresses, in order. */
export const localAssetFolders = () => [cacheFolder(), join(pluginsFolder(), 'pages')];
