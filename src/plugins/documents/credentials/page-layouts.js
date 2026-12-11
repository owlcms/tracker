/**
 * Paper layouts for credentials.
 *
 * A layout is a paper size divided into a grid of equal cells. Each cell holds
 * a badge space of a fixed size (the size badges are cut to), centered in the
 * cell. Each badge is centered in its space and made as large as possible,
 * keeping its proportions, inside a minimal padding. A template with the
 * proportions of its space (1:sqrt(2) for A6) gets the same padding on all sides.
 * Sizes in millimetres.
 *
 * Cut marks are crop marks outside the corners of the badges, or, when badges
 * touch each other (A4 4 per page), dashed guide lines along the cuts.
 */

const A4 = [210, 297];
const A4_LANDSCAPE = [297, 210];
const LETTER = [215.9, 279.4];
const LETTER_LANDSCAPE = [279.4, 215.9];
const A6 = [105, 148];
const FOUR_BY_SIX = [101.6, 152.4];

export const PAGE_LAYOUTS = {
	'A4 1 per page (A6)': { paper: A4, columns: 1, rows: 1, space: A6 },
	'A4 2 per page (A6)': { paper: A4_LANDSCAPE, columns: 2, rows: 1, space: A6 },
	'A4 4 per page (A6)': { paper: A4, columns: 2, rows: 2, space: A6, guideLines: true },
	'Letter 1 per page (4x6 in)': { paper: LETTER, columns: 1, rows: 1, space: FOUR_BY_SIX },
	'Letter 2 per page (4x6 in)': { paper: LETTER_LANDSCAPE, columns: 2, rows: 1, space: FOUR_BY_SIX }
};

export const DEFAULT_PAGE_LAYOUT = 'A4 1 per page (A6)';

const PT_PER_MM = 72 / 25.4;
const PADDING_MM = 3;
const MARK_GAP_MM = 2;
const MARK_LENGTH_MM = 5;

/** Crop marks: at each corner, two lines extending outward along the edges, away from the corner. */
function cropMarks(spaces) {
	const marks = [];
	for (const space of spaces) {
		for (const [x, dx] of [[space.left, -1], [space.left + space.width, 1]]) {
			for (const [y, dy] of [[space.top, -1], [space.top + space.height, 1]]) {
				marks.push({ x1: x + dx * MARK_GAP_MM, y1: y, x2: x + dx * (MARK_GAP_MM + MARK_LENGTH_MM), y2: y });
				marks.push({ x1: x, y1: y + dy * MARK_GAP_MM, x2: x, y2: y + dy * (MARK_GAP_MM + MARK_LENGTH_MM) });
			}
		}
	}
	return marks;
}

/** Guide lines across the sheet on the cuts; edges less than 1 mm apart share a line, sheet edges have none. */
function guideLines(spaces, width, height) {
	const positions = (edges, size) => {
		const lines = [];
		for (const edge of [...new Set(edges)].sort((a, b) => a - b)) {
			const last = lines[lines.length - 1];
			if (last !== undefined && edge - last < 1) lines[lines.length - 1] = (last + edge) / 2;
			else lines.push(edge);
		}
		return lines.filter((value) => value > 0.5 && value < size - 0.5);
	};
	const xs = positions(spaces.flatMap((space) => [space.left, space.left + space.width]), width);
	const ys = positions(spaces.flatMap((space) => [space.top, space.top + space.height]), height);
	return [...xs.map((x) => ({ x1: x, y1: 0, x2: x, y2: height })), ...ys.map((y) => ({ x1: 0, y1: y, x2: width, y2: y }))];
}

/**
 * Geometry of a sheet for a badge of the given size.
 * @param {string} name - layout name (key of PAGE_LAYOUTS)
 * @param {number} badgeWidth - badge width in points
 * @param {number} badgeHeight - badge height in points
 * @returns {{widthMm: number, heightMm: number, perSheet: number, spaces: Array<{left: number, top: number, width: number, height: number}>, scale: number, cuts: Array<{x1: number, y1: number, x2: number, y2: number}>, dashedCuts: boolean}}
 *   spaces and cut marks in millimetres from the top left of the sheet
 */
export function sheetGeometry(name, badgeWidth, badgeHeight) {
	const layout = PAGE_LAYOUTS[name] || PAGE_LAYOUTS[DEFAULT_PAGE_LAYOUT];
	const [widthMm, heightMm] = layout.paper;
	const [spaceWidth, spaceHeight] = layout.space;
	const cellWidth = widthMm / layout.columns;
	const cellHeight = heightMm / layout.rows;

	const spaces = [];
	for (let row = 0; row < layout.rows; row++) {
		for (let column = 0; column < layout.columns; column++) {
			spaces.push({
				left: column * cellWidth + (cellWidth - spaceWidth) / 2,
				top: row * cellHeight + (cellHeight - spaceHeight) / 2,
				width: spaceWidth,
				height: spaceHeight
			});
		}
	}

	const scale = Math.min(
		((spaceWidth - 2 * PADDING_MM) * PT_PER_MM) / badgeWidth,
		((spaceHeight - 2 * PADDING_MM) * PT_PER_MM) / badgeHeight
	);
	const cuts = layout.guideLines ? guideLines(spaces, widthMm, heightMm) : cropMarks(spaces);
	return { widthMm, heightMm, perSheet: spaces.length, spaces, scale, cuts, dashedCuts: Boolean(layout.guideLines) };
}
