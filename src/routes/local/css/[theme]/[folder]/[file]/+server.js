import { customThemeContent, otherAddress } from '$lib/server/board-themes.js';
import { styleSheetResponse } from '$lib/server/style-sheet-response.js';

/** A style sheet of a theme of the user, in css, css-public or css-video. With the name of another theme as the folder, it is that of this theme. */
export const GET = ({ params, request }) => styleSheetResponse(customThemeContent(params.theme, params.folder, params.file), { name: params.file, other: otherAddress(params), request });
