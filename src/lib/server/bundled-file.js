import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The path of an asset of the build, or of a file of static/, given its address. */
export function bundledFile(url) {
	const relative = decodeURIComponent(url.split('?')[0]).replace(/^\/+/, '');
	const candidates = [join(process.cwd(), relative), join(process.cwd(), 'static', relative), join(process.cwd(), 'build', 'client', relative)];
	// from this module (build/server/chunks/...), up to the folder that has client/ or server/
	let folder = dirname(fileURLToPath(import.meta.url));
	for (let i = 0; i < 6; i++) {
		candidates.push(join(folder, 'client', relative), join(folder, 'server', relative), join(folder, 'static', relative), join(folder, relative));
		folder = dirname(folder);
	}
	const file = candidates.find((candidate) => existsSync(candidate));
	if (!file) throw new Error(`${relative} is missing from this tracker`);
	return file;
}
