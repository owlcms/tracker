/**
 * A copy of an extension of the core, to start the credentials of a meet from: its config.js, its templates and its
 * background. It is a folder for the plugins folder: put there by the tracker, or downloaded as a zip file.
 */

import { existsSync, readFileSync } from 'node:fs';
import { renamePlugin } from '$lib/server/plugin-files.js';

const titleFor = (meetName) => `${meetName || 'My Competition'} - Credentials`;

function configFor(meetName) {
	const config = {
		name: titleFor(meetName),
		description: 'Accreditation badges with the templates of this meet',
		delegateTo: 'documents/credentials-core'
	};
	return `/**
 * The credentials of one meet.
 *
 * The name of this folder is the address of the page. It must be different for each meet, and contain no dot.
 * The Excel templates are in files/: they can be changed there, or downloaded and uploaded from the options of the page.
 * A picture named background (svg, png or jpeg) in files/ is drawn behind every card.
 */

export default ${JSON.stringify(config, null, 2)};
`;
}

/**
 * What is in a copy.
 * @param {object} copy
 * @param {string} copy.meetName name of the competition
 * @param {string|null} copy.configFile config.js of the extension of a meet, to copy; null to write a new one
 * @param {boolean} [copy.rename] whether to put the name of the competition in the copied config.js
 * @param {import('./template-files.js').TemplateFiles} copy.files
 * @returns {Array<{ name: string, content: Buffer }>}
 */
export function copyEntries({ meetName, configFile, rename = false, files }) {
	const config = configFile && existsSync(configFile) ? readFileSync(configFile, 'utf8') : null;
	const background = files.background();
	return [
		{ name: 'config.js', content: Buffer.from(config === null ? configFor(meetName) : rename ? renamePlugin(config, titleFor(meetName)) : config) },
		...files.list().map((name) => ({ name: `files/${name}`, content: readFileSync(files.fileOf(name)) })),
		...(background ? [{ name: `files/${background.name}`, content: background.content }] : [])
	];
}
