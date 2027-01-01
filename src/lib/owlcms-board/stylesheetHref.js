import { SHEETS_VERSION } from './copied/sheetsVersion.js';

/**
 * Where the style sheets of the components copied from OWLCMS are. In OWLCMS, this is a file with the same name.
 * An instance can have its own, which are then the `ownSheets` of the board: see server/instance-style-sheets.js.
 */
export function stylesheetHref(component, assetName) {
	const { url, version, names } = component.ownSheets || {};
	if (names?.includes(`${assetName}.css`)) return `${url}/${assetName}.css?v=${version}`;
	return `/owlcms-board/${component.stylesDir}/${assetName}.css?v=${SHEETS_VERSION}`;
}

/** those that are the same for all the styles */
export const localCssHref = (component, assetName) => `/owlcms-board/css/${assetName}.css?v=${SHEETS_VERSION}`;
