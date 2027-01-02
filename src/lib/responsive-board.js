/**
 * The rows of a board of OWLCMS, for the grid of the Mobile-Responsive theme: the medals have the same rows in both themes, and nothing is
 * computed here. See server/owlcms-medals.js and components/AthletesGrid.svelte
 */

/** the address of a flag, which the boards of OWLCMS have as an image */
export const flagOf = (image) => /src='([^']*)'/.exec(image || '')?.[1] || null;

/** a lift: the boards of OWLCMS have the parentheses of a failed one in the text */
const gridAttempt = ({ liftStatus, stringValue }) => ({
	liftStatus: liftStatus === 'fail' ? 'bad' : liftStatus,
	stringValue: String(stringValue ?? '').replace(/^\((.*)\)$/, '$1')
});

const gridRow = (row) => ({
	...row,
	flagUrl: flagOf(row.flagURL),
	sattempts: (row.sattempts || []).map(gridAttempt),
	cattempts: (row.cattempts || []).map(gridAttempt)
});

/** The medalists of each category, under its name, with a space between the categories */
export const medalRows = (categories) => (categories || []).flatMap(({ categoryName, leaders }, index) => [
	...(index > 0 ? [{ isSpacer: true }] : []),
	{ isTitle: true, title: categoryName },
	...(leaders || []).map(gridRow)
]);
