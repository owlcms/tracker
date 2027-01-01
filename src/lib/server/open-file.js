/** Opening files and folders on the computer of the tracker, for a user who is in front of it. */

import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

/** Whether the tracker runs on the computer of a user: not in a container, nor in the cloud */
export const isOnDesktop = () => !process.env.DOCKER && !process.env.FLY_APP_NAME;

const FORWARDED = ['forwarded', 'x-forwarded-for', 'x-real-ip'];

/**
 * Whether the browser that sent a request is on the computer of the tracker, by localhost or by the address of this computer.
 * When the request went through another server, the address is that of this server, so the answer is no.
 * @param {{ request: Request, getClientAddress: () => string }} event
 */
export function isFromThisComputer({ request, getClientAddress }) {
	if (!isOnDesktop() || FORWARDED.some((name) => request.headers.has(name))) return false;
	const address = getClientAddress().replace(/^::ffff:/i, '');
	return Object.values(networkInterfaces()).flat().some((own) => own.address === address) || /^(127\.|::1$)/.test(address);
}

/** Open a file with its default application, or a folder in the file manager. */
export function openWithDefaultApplication(path) {
	const [command, args] =
		process.platform === 'darwin'
			? ['open', [path]]
			: process.platform === 'win32'
				? ['cmd', ['/c', 'start', '', path]]
				: ['xdg-open', [path]];
	return new Promise((resolve, reject) => {
		const child = spawn(command, args, { detached: true, stdio: 'ignore' });
		child.once('error', reject);
		child.once('spawn', () => {
			child.unref();
			resolve();
		});
	});
}
