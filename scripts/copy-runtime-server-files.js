import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';

// Copies src/lib to build/lib, for what is not bundled by SvelteKit/Vite: the production entrypoint (start-with-ws.js), and
// the server files of the drop-in plugins. In development mode it is done before the server starts, for the drop-ins.

const src = 'src/lib';
const dest = 'build/lib';

try {
	fs.rmSync(dest, { recursive: true, force: true });
	const signature = createHash('sha1');
	const copy = (folder) => {
		for (const entry of fs.readdirSync(path.join(src, folder), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
			const file = path.join(folder, entry.name);
			if (entry.isDirectory()) {
				copy(file);
				continue;
			}
			// the other files at the top are for the browsers, and are in plugin-runtime
			if (!folder.startsWith('server') && !file.endsWith('.js')) continue;
			let content = fs.readFileSync(path.join(src, file));
			if (file.endsWith('.js')) {
				// Node does not know $lib
				const up = path.relative(folder, '').split(path.sep).join('/') || '.';
				content = content.toString('utf8').replace(/(from\s+|import\()(['"])\$lib\//g, `$1$2${up}/`);
			}
			signature.update(file).update(content);
			fs.mkdirSync(path.join(dest, folder), { recursive: true });
			fs.writeFileSync(path.join(dest, file), content);
		}
	};
	copy('');
	// the drop-ins are prepared again when this changes
	fs.writeFileSync(path.join(dest, 'signature.txt'), signature.digest('hex'));
	console.log(`✓ Copied ${src} to ${dest} (with $lib paths transformed)`);
} catch (err) {
	console.error('✗ Failed to copy runtime server files:', err.message);
	process.exit(1);
}

// Copy Paged.js polyfill to static folder (needed for production builds)
try {
	const pagedSrc = 'node_modules/pagedjs/dist/paged.polyfill.js';
	const pagedDest = 'static/paged.polyfill.js';
	fs.copyFileSync(pagedSrc, pagedDest);
	console.log(`✓ Copied ${pagedSrc} to ${pagedDest}`);
} catch (err) {
	console.error('✗ Failed to copy Paged.js polyfill:', err.message);
	process.exit(1);
}
