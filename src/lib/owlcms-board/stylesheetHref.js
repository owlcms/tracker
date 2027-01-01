import { SHEETS_VERSION } from './copied/sheetsVersion.js';

/**
 * Where the style sheets of the components copied from OWLCMS are. In OWLCMS, this is a file with the same name.
 * The themes of the user and the changes to the others are the `sheetAddresses` of the board: see server/board-themes.js.
 */
export function stylesheetHref(component, assetName) {
	return component.sheetAddresses?.[assetName] ?? `/owlcms-board/${component.stylesDir}/${assetName}.css?v=${SHEETS_VERSION}`;
}

/** those that are the same for all the themes */
export const localCssHref = (component, assetName) => `/owlcms-board/css/${assetName}.css?v=${SHEETS_VERSION}`;
