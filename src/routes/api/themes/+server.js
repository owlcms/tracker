/**
 * The themes of the scoreboards, which are not those of one plugin: see $lib/server/board-themes.js
 *
 * POST { action: 'create', name, theme }   make a theme, from the one given in `theme`
 * POST { action: 'select', theme, style }  the theme for all the scoreboards, '' for none, and the style that their cards open
 * POST { action: 'openFolder' }            open the folder of the themes, for a browser on the computer of the tracker only
 *
 * The body must be JSON: a page of another site cannot send it.
 */

import { json } from '@sveltejs/kit';
import { messageText } from '$lib/message-texts.js';
import { preparedThemesFolder, selectTheme } from '$lib/server/board-themes.js';
import { isFromThisComputer, openWithDefaultApplication } from '$lib/server/open-file.js';
import { LANGUAGE_HEADER, translatedResult } from '$lib/server/plugin-texts.js';
import { createListedTheme } from '$lib/server/theme-instances.js';

async function openFolder() {
	const folder = preparedThemesFolder();
	try {
		await openWithDefaultApplication(folder);
	} catch (error) {
		return { success: false, message: messageText('NotOpened', folder, error.message) };
	}
	return { success: true, message: messageText('Opened', folder) };
}

export async function POST({ request, getClientAddress }) {
	if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ success: false, error: 'json_required' }, { status: 415 });
	const { action, name, theme, style } = (await request.json().catch(() => null)) || {};
	const answer = (result) => json(translatedResult(result, request.headers.get(LANGUAGE_HEADER)));
	if (action === 'create') return answer(createListedTheme(name, theme));
	if (action === 'select') return answer(selectTheme(theme, style));
	if (action === 'openFolder') {
		if (!isFromThisComputer({ request, getClientAddress })) return json({ success: false, error: 'not_this_computer' }, { status: 403 });
		return answer(await openFolder());
	}
	return json({ success: false, error: 'unknown_action' }, { status: 400 });
}
