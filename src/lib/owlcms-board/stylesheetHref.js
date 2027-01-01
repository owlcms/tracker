import { SHEETS_VERSION } from './copied/sheetsVersion.js';

/**
 * Where the style sheets of the components copied from OWLCMS are. In OWLCMS, this is a file with the same name.
 */
export function stylesheetHref(component, assetName) {
	return `/owlcms-board/${component.stylesDir}/${assetName}.css?v=${SHEETS_VERSION}`;
}
