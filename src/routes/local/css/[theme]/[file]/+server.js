import { otherAddress, themeContent } from '$lib/server/board-themes.js';
import { styleSheetResponse } from '$lib/server/style-sheet-response.js';

/** A style sheet of a theme of OWLCMS. For a theme of the user, it is that of the room, in its folder. */
export const GET = ({ params, request }) => styleSheetResponse(themeContent(params.theme, params.file), { name: params.file, other: otherAddress(params), request });
