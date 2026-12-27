/**
 * XLSX layout builder
 *
 * Reads the first worksheet of an XLSX template and produces a layout model that
 * the page renders with absolutely positioned elements:
 * - column widths and row heights (in points), merged cells
 * - cell blocks with text, font, fill and alignment
 * - border segments centered on the grid lines (as Excel draws them)
 * - pictures placed in cells (Excel "Place in Cell", stored as rich values)
 * - floating pictures anchored to cells (drawings)
 *
 * The printed area is the Excel print area, otherwise the jx:area of the cell
 * comment that declares it (JXLS convention), otherwise the sheet dimension.
 * The Excel scale and fit-to-page settings are applied to the badge. Cell text is copied as is: JEXL
 * expressions such as ${athlete.fixedName} are not evaluated here.
 */

import AdmZip from 'adm-zip';
import { child, childrenNamed, descendants, parseXml, path, textContent } from './xml-lite.js';

const EMU_PER_PT = 12700;
const PX_TO_PT = 0.75;

// SpreadsheetML theme color index -> clrScheme element (light/dark are swapped)
const THEME_ORDER = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];

// Default indexed color palette (64 = system foreground, 65 = system background)
const INDEXED_COLORS = [
	'000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF',
	'000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF',
	'800000', '008000', '000080', '808000', '800080', '008080', 'C0C0C0', '808080',
	'9999FF', '993366', 'FFFFCC', 'CCFFFF', '660066', 'FF8080', '0066CC', 'CCCCFF',
	'000080', 'FF00FF', 'FFFF00', '00FFFF', '800080', '800000', '008080', '0000FF',
	'00CCFF', 'CCFFFF', 'CCFFCC', 'FFFF99', '99CCFF', 'FF99CC', 'CC99FF', 'FFCC99',
	'3366FF', '33CCCC', '99CC00', 'FFCC00', 'FF9900', 'FF6600', '666699', '969696',
	'003366', '339966', '003300', '333300', '993300', '993366', '333399', '333333',
	'000000', 'FFFFFF'
];

// Border styles: CSS width (pt), CSS style, and precedence when two cells share an edge
const BORDER_STYLES = {
	hair: { width: 0.5, css: 'solid', rank: 1 },
	dotted: { width: 0.75, css: 'dotted', rank: 2 },
	dashDotDot: { width: 0.75, css: 'dotted', rank: 3 },
	dashDot: { width: 0.75, css: 'dashed', rank: 4 },
	dashed: { width: 0.75, css: 'dashed', rank: 5 },
	thin: { width: 0.75, css: 'solid', rank: 6 },
	mediumDashDotDot: { width: 1.5, css: 'dashed', rank: 7 },
	slantDashDot: { width: 1.5, css: 'dashed', rank: 8 },
	mediumDashDot: { width: 1.5, css: 'dashed', rank: 9 },
	mediumDashed: { width: 1.5, css: 'dashed', rank: 10 },
	medium: { width: 1.5, css: 'solid', rank: 11 },
	thick: { width: 2.25, css: 'solid', rank: 12 },
	double: { width: 2.25, css: 'double', rank: 13 }
};

// paperSize code -> [width, height] in mm (portrait)
const PAPER_SIZES = {
	1: [215.9, 279.4], // Letter
	5: [215.9, 355.6], // Legal
	8: [297, 420], // A3
	9: [210, 297], // A4
	11: [148, 210] // A5
};

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp' };

/** Convert a cell reference such as "C17" to zero-based { row, col }. */
export function parseCellRef(ref) {
	const match = /^\$?([A-Z]+)\$?(\d+)$/.exec(String(ref).trim().toUpperCase());
	if (!match) return null;
	let col = 0;
	for (const ch of match[1]) col = col * 26 + ch.charCodeAt(0) - 64;
	return { row: Number(match[2]) - 1, col: col - 1 };
}

/** Convert zero-based { row, col } to a cell reference such as "C17". */
export function toCellRef(row, col) {
	let letters = '';
	for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) {
		letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
	}
	return `${letters}${row + 1}`;
}

function parseRange(range) {
	const [first, last] = String(range).split(':');
	const start = parseCellRef(first);
	const end = parseCellRef(last || first);
	if (!start || !end) return null;
	return {
		firstRow: Math.min(start.row, end.row),
		firstCol: Math.min(start.col, end.col),
		lastRow: Math.max(start.row, end.row),
		lastCol: Math.max(start.col, end.col)
	};
}

// ---------------------------------------------------------------------------
// Package access
// ---------------------------------------------------------------------------

function resolveTarget(basePart, target) {
	if (target.startsWith('/')) return target.slice(1);
	const parts = basePart.split('/').slice(0, -1);
	for (const segment of target.split('/')) {
		if (segment === '..') parts.pop();
		else if (segment !== '.') parts.push(segment);
	}
	return parts.join('/');
}

function relsPath(part) {
	const slash = part.lastIndexOf('/');
	return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
}

class Package {
	constructor(buffer) {
		this.zip = new AdmZip(buffer);
	}

	has(part) {
		return Boolean(part && this.zip.getEntry(part));
	}

	buffer(part) {
		const entry = part ? this.zip.getEntry(part) : null;
		return entry ? entry.getData() : null;
	}

	xml(part) {
		const data = this.buffer(part);
		return data ? parseXml(data.toString('utf8')) : null;
	}

	/** Relationships of a part: Map id -> { type, target (resolved part name) } */
	rels(part) {
		const map = new Map();
		const root = this.xml(relsPath(part));
		for (const rel of childrenNamed(root, 'Relationship')) {
			const external = rel.attrs.TargetMode === 'External';
			map.set(rel.attrs.Id, {
				type: rel.attrs.Type || '',
				target: external ? rel.attrs.Target : resolveTarget(part, rel.attrs.Target)
			});
		}
		return map;
	}

	relOfType(part, suffix) {
		for (const rel of this.rels(part).values()) {
			if (rel.type.endsWith(suffix)) return rel.target;
		}
		return null;
	}

	dataUrl(part) {
		const data = this.buffer(part);
		if (!data) return null;
		const ext = part.split('.').pop().toLowerCase();
		const mime = IMAGE_TYPES[ext];
		if (!mime) return null; // EMF/WMF and other formats browsers cannot display
		return `data:${mime};base64,${data.toString('base64')}`;
	}
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

function readTheme(pkg, workbookPart) {
	const themePart = pkg.relOfType(workbookPart, '/theme');
	const theme = pkg.xml(themePart);
	const scheme = descendants(theme, 'clrScheme')[0];
	return THEME_ORDER.map((name) => {
		const entry = child(scheme, name);
		const srgb = child(entry, 'srgbClr');
		if (srgb) return srgb.attrs.val;
		const sys = child(entry, 'sysClr');
		if (sys) return sys.attrs.lastClr || (sys.attrs.val === 'window' ? 'FFFFFF' : '000000');
		return null;
	});
}

function applyTint(hex, tint) {
	if (!tint) return hex;
	let r = parseInt(hex.slice(0, 2), 16) / 255;
	let g = parseInt(hex.slice(2, 4), 16) / 255;
	let b = parseInt(hex.slice(4, 6), 16) / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	let h = 0;
	let s = 0;
	let l = (max + min) / 2;
	if (max !== min) {
		const d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
		else if (max === g) h = (b - r) / d + 2;
		else h = (r - g) / d + 4;
		h /= 6;
	}
	l = tint < 0 ? l * (1 + tint) : l * (1 - tint) + tint;
	const hue = (p, q, t) => {
		if (t < 0) t += 1;
		if (t > 1) t -= 1;
		if (t < 1 / 6) return p + (q - p) * 6 * t;
		if (t < 1 / 2) return q;
		if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
		return p;
	};
	if (s === 0) {
		r = g = b = l;
	} else {
		const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
		const p = 2 * l - q;
		r = hue(p, q, h + 1 / 3);
		g = hue(p, q, h);
		b = hue(p, q, h - 1 / 3);
	}
	const toHex = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
	return `${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function resolveColor(colorElement, themeColors) {
	if (!colorElement) return null;
	const { rgb, theme, indexed, tint, auto } = colorElement.attrs;
	let hex = null;
	if (rgb) hex = rgb.length === 8 ? rgb.slice(2) : rgb;
	else if (theme !== undefined) hex = themeColors[Number(theme)] || null;
	else if (indexed !== undefined) hex = INDEXED_COLORS[Number(indexed)] || '000000';
	else if (auto) hex = '000000';
	if (!hex) return null;
	return `#${applyTint(hex.toUpperCase(), Number(tint || 0))}`;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

function fontFamily(name) {
	const fallbacks = /narrow|condensed/i.test(name)
		? "'Arial Narrow', 'Roboto Condensed', sans-serif"
		: 'Arial, Helvetica, sans-serif';
	return name ? `'${name}', ${fallbacks}` : fallbacks;
}

function readStyles(pkg, workbookPart, themeColors) {
	const styles = pkg.xml(pkg.relOfType(workbookPart, '/styles'));

	const fonts = childrenNamed(child(styles, 'fonts'), 'font').map((font) => {
		const underline = child(font, 'u');
		return {
			name: child(font, 'name')?.attrs.val || '',
			size: Number(child(font, 'sz')?.attrs.val || 11),
			bold: Boolean(child(font, 'b')) && child(font, 'b').attrs.val !== '0',
			italic: Boolean(child(font, 'i')) && child(font, 'i').attrs.val !== '0',
			underline: Boolean(underline) && underline.attrs.val !== 'none',
			strike: Boolean(child(font, 'strike')) && child(font, 'strike').attrs.val !== '0',
			color: resolveColor(child(font, 'color'), themeColors)
		};
	});

	const fills = childrenNamed(child(styles, 'fills'), 'fill').map((fill) => {
		const pattern = child(fill, 'patternFill');
		if (!pattern || !pattern.attrs.patternType || pattern.attrs.patternType === 'none') return null;
		if (pattern.attrs.patternType === 'solid') {
			return resolveColor(child(pattern, 'fgColor'), themeColors);
		}
		// Other patterns are approximated by their foreground color
		return resolveColor(child(pattern, 'fgColor'), themeColors) || resolveColor(child(pattern, 'bgColor'), themeColors);
	});

	const borders = childrenNamed(child(styles, 'borders'), 'border').map((border) => {
		const side = (...names) => {
			for (const name of names) {
				const element = child(border, name);
				const style = element?.attrs.style;
				if (style && BORDER_STYLES[style]) {
					return { style, color: resolveColor(child(element, 'color'), themeColors) || '#000000' };
				}
			}
			return null;
		};
		return {
			left: side('left', 'start'),
			right: side('right', 'end'),
			top: side('top'),
			bottom: side('bottom')
		};
	});

	const xfs = childrenNamed(child(styles, 'cellXfs'), 'xf').map((xf) => {
		const alignment = child(xf, 'alignment')?.attrs || {};
		return {
			font: fonts[Number(xf.attrs.fontId || 0)] || fonts[0],
			fill: fills[Number(xf.attrs.fillId || 0)] || null,
			border: borders[Number(xf.attrs.borderId || 0)] || borders[0],
			horizontal: alignment.horizontal || 'general',
			vertical: alignment.vertical || 'bottom',
			wrap: alignment.wrapText === '1' || alignment.wrapText === 'true',
			indent: Number(alignment.indent || 0),
			rotation: Number(alignment.textRotation || 0),
			shrink: alignment.shrinkToFit === '1' || alignment.shrinkToFit === 'true'
		};
	});

	return { fonts, xfs };
}

// ---------------------------------------------------------------------------
// Cell contents
// ---------------------------------------------------------------------------

function readSharedStrings(pkg, workbookPart) {
	const root = pkg.xml(pkg.relOfType(workbookPart, '/sharedStrings'));
	return childrenNamed(root, 'si').map((si) => {
		const plain = child(si, 't');
		if (plain) return textContent(plain);
		return childrenNamed(si, 'r').map((run) => textContent(child(run, 't'))).join('');
	});
}

/**
 * Images placed in cells are rich values. The cell's vm attribute (1-based)
 * points into valueMetadata, which points into the XLRICHVALUE future metadata,
 * which gives the rich value index; the rich value holds the index of the image
 * relationship in richValueRel.xml.
 * @returns {(vm: number) => string|null} data URL lookup
 */
function readCellImages(pkg, workbookPart) {
	const metadataPart = pkg.relOfType(workbookPart, '/sheetMetadata');
	const richValuePart = pkg.relOfType(workbookPart, '/rdRichValue');
	const structurePart = pkg.relOfType(workbookPart, '/rdRichValueStructure');
	const relPart = pkg.relOfType(workbookPart, '/richValueRel');
	if (!metadataPart || !richValuePart || !relPart) return () => null;

	const metadata = pkg.xml(metadataPart);
	const futureRichValues = childrenNamed(metadata, 'futureMetadata').find((f) => f.attrs.name === 'XLRICHVALUE');
	const richValueIndexByBlock = childrenNamed(futureRichValues, 'bk').map((bk) => {
		const rvb = descendants(bk, 'rvb')[0];
		return rvb ? Number(rvb.attrs.i) : null;
	});
	const valueBlocks = childrenNamed(child(metadata, 'valueMetadata'), 'bk').map((bk) => {
		const rc = child(bk, 'rc');
		return rc ? Number(rc.attrs.v) : null;
	});

	const structures = childrenNamed(pkg.xml(structurePart), 's').map((s) =>
		childrenNamed(s, 'k').findIndex((k) => k.attrs.n === '_rvRel:LocalImageIdentifier')
	);
	const richValues = childrenNamed(pkg.xml(richValuePart), 'rv');
	const relIds = childrenNamed(pkg.xml(relPart), 'rel').map((rel) => rel.attrs['r:id']);
	const relTargets = pkg.rels(relPart);
	const cache = new Map();

	return (vm) => {
		if (cache.has(vm)) return cache.get(vm);
		let url = null;
		const block = valueBlocks[vm - 1];
		const richValueIndex = block === null || block === undefined ? null : richValueIndexByBlock[block];
		const richValue = richValueIndex === null || richValueIndex === undefined ? null : richValues[richValueIndex];
		if (richValue) {
			const keyIndex = structures[Number(richValue.attrs.s || 0)];
			const value = childrenNamed(richValue, 'v')[keyIndex >= 0 ? keyIndex : 0];
			const relId = relIds[Number(textContent(value))];
			const target = relTargets.get(relId)?.target;
			url = target ? pkg.dataUrl(target) : null;
		}
		cache.set(vm, url);
		return url;
	};
}

function readComments(pkg, sheetPart) {
	const comments = [];
	const part = pkg.relOfType(sheetPart, '/comments');
	for (const comment of descendants(pkg.xml(part), 'comment')) {
		comments.push({ ref: comment.attrs.ref, text: textContent(child(comment, 'text')) });
	}
	return comments;
}

/**
 * Print area of a sheet (defined name _xlnm.Print_Area). Whole columns ($A:$I)
 * or whole rows ($1:$20) take the missing bounds from the base area. When there
 * are several ranges, the first one is used.
 */
function readPrintArea(workbook, sheetIndex, baseArea) {
	const definedName = descendants(workbook, 'definedName').find(
		(d) => d.attrs.name === '_xlnm.Print_Area' && Number(d.attrs.localSheetId ?? -1) === sheetIndex
	);
	if (!definedName) return null;
	const first = textContent(definedName).split(',')[0];
	const reference = first.slice(first.lastIndexOf('!') + 1).replace(/\$/g, '');
	const [start, end = start] = reference.split(':');
	const columns = /^[A-Z]+$/i;
	const rows = /^\d+$/;
	if (columns.test(start) && columns.test(end)) {
		const firstCol = parseCellRef(`${start}1`).col;
		const lastCol = parseCellRef(`${end}1`).col;
		return { ...baseArea, firstCol: Math.min(firstCol, lastCol), lastCol: Math.max(firstCol, lastCol) };
	}
	if (rows.test(start) && rows.test(end)) {
		const firstRow = Number(start) - 1;
		const lastRow = Number(end) - 1;
		return { ...baseArea, firstRow: Math.min(firstRow, lastRow), lastRow: Math.max(firstRow, lastRow) };
	}
	return parseRange(`${start}:${end}`);
}

function readJxlsArea(comments) {
	for (const { ref, text } of comments) {
		const area = /jx:area\s*\(\s*lastCell\s*=\s*"([^"]+)"/.exec(text);
		if (!area) continue;
		const each = /jx:each\s*\(([^)]*)\)/.exec(text);
		const attr = (name) => (each ? new RegExp(`${name}\\s*=\\s*"([^"]*)"`).exec(each[1])?.[1] : undefined);
		return {
			range: parseRange(`${ref}:${area[1]}`),
			each: each ? { items: attr('items'), var: attr('var') } : null
		};
	}
	return null;
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/** Column width in characters -> points, using Excel's pixel rounding. */
function columnWidthPt(width, maxDigitWidth) {
	const px = Math.trunc(((256 * width + Math.trunc(128 / maxDigitWidth)) / 256) * maxDigitWidth);
	return px * PX_TO_PT;
}

function cumulative(sizes) {
	const offsets = [0];
	for (const size of sizes) offsets.push(offsets[offsets.length - 1] + size);
	return offsets;
}

const round = (value) => Math.round(value * 100) / 100;

// ---------------------------------------------------------------------------
// Drawings (floating pictures)
// ---------------------------------------------------------------------------

function readFloatingImages(pkg, sheetPart, colOffsets, rowOffsets, columnSize, rowSize) {
	const drawingPart = pkg.relOfType(sheetPart, '/drawing');
	const drawing = pkg.xml(drawingPart);
	if (!drawing) return [];
	const rels = pkg.rels(drawingPart);

	const colX = (col) => (col < colOffsets.length ? colOffsets[col] : colOffsets[colOffsets.length - 1] + (col - colOffsets.length + 1) * columnSize);
	const rowY = (row) => (row < rowOffsets.length ? rowOffsets[row] : rowOffsets[rowOffsets.length - 1] + (row - rowOffsets.length + 1) * rowSize);
	// Offsets are clamped to the size of their cell, as Excel does when drawing
	const point = (marker) => {
		const col = Number(textContent(child(marker, 'col')));
		const row = Number(textContent(child(marker, 'row')));
		const colOff = Number(textContent(child(marker, 'colOff'))) / EMU_PER_PT;
		const rowOff = Number(textContent(child(marker, 'rowOff'))) / EMU_PER_PT;
		return {
			x: colX(col) + Math.min(colOff, colX(col + 1) - colX(col)),
			y: rowY(row) + Math.min(rowOff, rowY(row + 1) - rowY(row))
		};
	};

	const images = [];
	for (const anchor of drawing.children) {
		const pic = child(anchor, 'pic');
		if (!pic) continue; // shapes, charts and groups are not rendered
		const properties = path(pic, 'nvPicPr', 'cNvPr');
		if (properties?.attrs.hidden === '1') continue;

		let from;
		let to;
		if (anchor.name === 'twoCellAnchor') {
			from = point(child(anchor, 'from'));
			to = point(child(anchor, 'to'));
		} else {
			const ext = child(anchor, 'ext');
			const cx = Number(ext?.attrs.cx || 0) / EMU_PER_PT;
			const cy = Number(ext?.attrs.cy || 0) / EMU_PER_PT;
			if (anchor.name === 'oneCellAnchor') {
				from = point(child(anchor, 'from'));
			} else {
				const pos = child(anchor, 'pos');
				from = { x: Number(pos?.attrs.x || 0) / EMU_PER_PT, y: Number(pos?.attrs.y || 0) / EMU_PER_PT };
			}
			to = { x: from.x + cx, y: from.y + cy };
		}

		const blip = path(pic, 'blipFill', 'blip');
		const svgBlip = descendants(blip, 'svgBlip')[0];
		const relId = svgBlip?.attrs['r:embed'] || blip?.attrs['r:embed'];
		const target = rels.get(relId)?.target;
		const src = target ? pkg.dataUrl(target) : null;
		if (!src) continue;

		images.push({
			name: properties?.attrs.name || '',
			description: properties?.attrs.descr || '',
			src,
			left: from.x,
			top: from.y,
			width: to.x - from.x,
			height: to.y - from.y
		});
	}
	return images;
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

/** True if the text is exactly one ${...} expression (such a cell may receive a picture). */
function isSingleExpression(text) {
	if (typeof text !== 'string') return false;
	const trimmed = text.trim();
	return trimmed.startsWith('${') && trimmed.endsWith('}') && trimmed.indexOf('${', 2) < 0;
}

function fontCss(font) {
	const parts = [
		`font-family: ${fontFamily(font.name)}`,
		`font-size: ${font.size}pt`,
		`font-weight: ${font.bold ? 700 : 400}`,
		`font-style: ${font.italic ? 'italic' : 'normal'}`
	];
	if (font.color) parts.push(`color: ${font.color}`);
	const decorations = [font.underline && 'underline', font.strike && 'line-through'].filter(Boolean);
	if (decorations.length) parts.push(`text-decoration: ${decorations.join(' ')}`);
	return parts.join('; ');
}

const JUSTIFY = { left: 'flex-start', center: 'center', centerContinuous: 'center', right: 'flex-end', fill: 'flex-start', justify: 'flex-start', distributed: 'center' };
const ALIGN = { top: 'flex-start', center: 'center', bottom: 'flex-end', justify: 'flex-start', distributed: 'center' };

function blockCss(xf, isNumber) {
	let horizontal = xf.horizontal;
	if (horizontal === 'general') horizontal = isNumber ? 'right' : 'left';
	const textAlign = horizontal === 'centerContinuous' ? 'center' : horizontal === 'fill' ? 'left' : horizontal;
	const parts = [
		fontCss(xf.font),
		`justify-content: ${JUSTIFY[horizontal] || 'flex-start'}`,
		`align-items: ${ALIGN[xf.vertical] || 'flex-end'}`,
		`text-align: ${textAlign}`,
		`white-space: ${xf.wrap ? 'pre-wrap' : 'pre'}`
	];
	if (xf.fill) parts.push(`background-color: ${xf.fill}`);
	if (xf.indent) parts.push(`padding-${horizontal === 'right' ? 'right' : 'left'}: ${xf.indent * 9}pt`);
	return parts.join('; ');
}

function textCss(xf) {
	const rotation = xf.rotation;
	if (!rotation) return '';
	if (rotation === 255) return 'writing-mode: vertical-rl; text-orientation: upright';
	const degrees = rotation <= 90 ? -rotation : rotation - 90;
	return `display: inline-block; transform: rotate(${degrees}deg)`;
}

/**
 * Build the layout model of the first worksheet of an XLSX file.
 * @param {Buffer|Uint8Array} buffer - XLSX file contents
 * @returns {object} layout model (JSON serializable)
 */
export function buildLayout(buffer) {
	const pkg = new Package(Buffer.from(buffer));
	const workbookPart = resolveTarget('', [...pkg.rels('').values()].find((r) => r.type.endsWith('/officeDocument'))?.target || 'xl/workbook.xml');
	const workbook = pkg.xml(workbookPart);
	const sheetIndex = 0;
	const firstSheet = descendants(workbook, 'sheet')[sheetIndex];
	const sheetPart = pkg.rels(workbookPart).get(firstSheet?.attrs['r:id'])?.target;
	const sheet = pkg.xml(sheetPart);
	if (!sheet) throw new Error('No worksheet found in template');

	const themeColors = readTheme(pkg, workbookPart);
	const { fonts, xfs } = readStyles(pkg, workbookPart, themeColors);
	const sharedStrings = readSharedStrings(pkg, workbookPart);
	const cellImage = readCellImages(pkg, workbookPart);
	const comments = readComments(pkg, sheetPart);
	const jxls = readJxlsArea(comments);

	// Area to render: the print area, else the jx:area, else the used range
	const dimension = parseRange(child(sheet, 'dimension')?.attrs.ref || 'A1');
	const area = readPrintArea(workbook, sheetIndex, jxls?.range || dimension) || jxls?.range || dimension;

	// Column widths
	const defaultFont = fonts[0] || { size: 11 };
	const maxDigitWidth = Math.max(5, Math.round((7 * defaultFont.size) / 11));
	const format = child(sheet, 'sheetFormatPr')?.attrs || {};
	const defaultColumnChars = Number(format.defaultColWidth || Number(format.baseColWidth || 8) + 0.43);
	const defaultColumnPt = columnWidthPt(defaultColumnChars, maxDigitWidth);
	const defaultRowPt = Number(format.defaultRowHeight || 15);

	const columnWidths = [];
	const columnStyles = [];
	for (let c = 0; c <= area.lastCol; c++) columnWidths.push(defaultColumnPt);
	for (const col of childrenNamed(child(sheet, 'cols'), 'col')) {
		const min = Number(col.attrs.min) - 1;
		const max = Number(col.attrs.max) - 1;
		for (let c = min; c <= Math.min(max, area.lastCol); c++) {
			columnWidths[c] = col.attrs.hidden === '1' ? 0 : col.attrs.width !== undefined ? columnWidthPt(Number(col.attrs.width), maxDigitWidth) : defaultColumnPt;
			if (col.attrs.style !== undefined) columnStyles[c] = Number(col.attrs.style);
		}
	}

	// Rows and cells
	const rowHeights = [];
	const rowStyles = [];
	for (let r = 0; r <= area.lastRow; r++) rowHeights.push(defaultRowPt);
	const cells = new Map();
	for (const row of childrenNamed(child(sheet, 'sheetData'), 'row')) {
		const r = Number(row.attrs.r) - 1;
		if (r <= area.lastRow) {
			if (row.attrs.hidden === '1') rowHeights[r] = 0;
			else if (row.attrs.ht !== undefined) rowHeights[r] = Number(row.attrs.ht);
			if (row.attrs.customFormat === '1' && row.attrs.s !== undefined) rowStyles[r] = Number(row.attrs.s);
		}
		for (const c of childrenNamed(row, 'c')) {
			const ref = parseCellRef(c.attrs.r);
			if (!ref) continue;
			const type = c.attrs.t || 'n';
			const raw = textContent(child(c, 'v'));
			let text = '';
			if (type === 's') text = sharedStrings[Number(raw)] ?? '';
			else if (type === 'inlineStr') text = textContent(child(c, 'is'));
			else if (type === 'b') text = raw === '1' ? 'TRUE' : 'FALSE';
			else if (type !== 'e') text = raw;
			const image = c.attrs.vm !== undefined ? cellImage(Number(c.attrs.vm)) : null;
			cells.set(`${ref.row},${ref.col}`, {
				style: c.attrs.s !== undefined ? Number(c.attrs.s) : undefined,
				text,
				isNumber: type === 'n' && raw !== '',
				image
			});
		}
	}

	const styleAt = (r, c) => {
		const cell = cells.get(`${r},${c}`);
		const index = cell?.style ?? rowStyles[r] ?? columnStyles[c] ?? 0;
		return xfs[index] || xfs[0];
	};

	// Merged ranges, clipped to the area
	const merges = childrenNamed(child(sheet, 'mergeCells'), 'mergeCell')
		.map((m) => parseRange(m.attrs.ref))
		.filter((m) => m && m.firstRow <= area.lastRow && m.lastRow >= area.firstRow && m.firstCol <= area.lastCol && m.lastCol >= area.firstCol);
	const mergeAt = new Map();
	for (const m of merges) {
		for (let r = m.firstRow; r <= m.lastRow; r++) {
			for (let c = m.firstCol; c <= m.lastCol; c++) mergeAt.set(`${r},${c}`, m);
		}
	}

	// Offsets relative to the area origin
	const areaColumnWidths = columnWidths.slice(area.firstCol, area.lastCol + 1);
	const areaRowHeights = rowHeights.slice(area.firstRow, area.lastRow + 1);
	const colX = cumulative(areaColumnWidths);
	const rowY = cumulative(areaRowHeights);
	const x = (c) => colX[c - area.firstCol];
	const y = (r) => rowY[r - area.firstRow];

	// Cell blocks. A block holding a single ${...} expression may receive a picture;
	// its border is recorded as a frame so that it can be drawn around the picture.
	const blocks = [];
	const framed = [];
	for (let r = area.firstRow; r <= area.lastRow; r++) {
		for (let c = area.firstCol; c <= area.lastCol; c++) {
			const merge = mergeAt.get(`${r},${c}`);
			// only the top-left cell of a merged range (clipped to the area) produces a block
			if (merge && (r !== Math.max(merge.firstRow, area.firstRow) || c !== Math.max(merge.firstCol, area.firstCol))) continue;
			const lastRow = merge ? Math.min(merge.lastRow, area.lastRow) : r;
			const lastCol = merge ? Math.min(merge.lastCol, area.lastCol) : c;
			const cell = cells.get(`${r},${c}`);
			const xf = styleAt(r, c);
			if (!cell?.text && !cell?.image && !xf.fill) continue;
			const block = {
				ref: toCellRef(r, c),
				range: merge ? `${toCellRef(r, c)}:${toCellRef(lastRow, lastCol)}` : toCellRef(r, c),
				left: round(x(c)),
				top: round(y(r)),
				width: round(x(lastCol + 1) - x(c)),
				height: round(y(lastRow + 1) - y(r)),
				text: cell?.image ? '' : cell?.text || '',
				image: cell?.image || null,
				css: blockCss(xf, cell?.isNumber),
				textCss: textCss(xf),
				// text that does not fit is reduced when the cell wraps or shrinks to fit
				fit: xf.wrap ? 'wrap' : xf.shrink ? 'shrink' : null,
				fontSize: xf.font.size
			};
			blocks.push(block);
			if (isSingleExpression(cell?.text)) {
				framed.push({ block, firstRow: r, firstCol: c, lastRow, lastCol, frame: {} });
			}
		}
	}

	// Border segments on the grid lines, merged along runs of identical borders
	const borderAt = (r, c, side) => {
		if (r < area.firstRow || r > area.lastRow || c < area.firstCol || c > area.lastCol) return null;
		return styleAt(r, c).border?.[side] || null;
	};
	const stronger = (a, b) => {
		if (!a) return b;
		if (!b) return a;
		return BORDER_STYLES[b.style].rank > BORDER_STYLES[a.style].rank ? b : a;
	};
	const sameMerge = (r1, c1, r2, c2) => {
		const m = mergeAt.get(`${r1},${c1}`);
		return Boolean(m) && m === mergeAt.get(`${r2},${c2}`);
	};
	// framed block whose edge is on a vertical (column line c, row r) or horizontal (row line r, column c) line
	const frameOwner = (orientation, line, index) => {
		for (const f of framed) {
			if (orientation === 'v' && index >= f.firstRow && index <= f.lastRow) {
				if (line === f.firstCol) return { f, side: 'left' };
				if (line === f.lastCol + 1) return { f, side: 'right' };
			}
			if (orientation === 'h' && index >= f.firstCol && index <= f.lastCol) {
				if (line === f.firstRow) return { f, side: 'top' };
				if (line === f.lastRow + 1) return { f, side: 'bottom' };
			}
		}
		return null;
	};
	const segments = [];
	const pushSegment = (orientation, border, start, end, at, owner) => {
		const { width, css } = BORDER_STYLES[border.style];
		const frame = owner ? owner.f.block.range : undefined;
		if (owner) owner.f.frame[owner.side] = stronger(owner.f.frame[owner.side], border);
		const last = segments[segments.length - 1];
		if (last && last.orientation === orientation && last.at === at && last.end === start && last.style === css && last.color === border.color && last.thickness === width && last.frame === frame) {
			last.end = end;
			return;
		}
		segments.push({ orientation, at, start, end, style: css, color: border.color, thickness: width, ...(frame ? { frame } : {}) });
	};
	// vertical lines: between column c-1 and c
	for (let c = area.firstCol; c <= area.lastCol + 1; c++) {
		for (let r = area.firstRow; r <= area.lastRow; r++) {
			if (sameMerge(r, c - 1, r, c)) continue;
			const border = stronger(borderAt(r, c - 1, 'right'), borderAt(r, c, 'left'));
			if (border) pushSegment('v', border, round(y(r)), round(y(r + 1)), round(x(c)), frameOwner('v', c, r));
		}
	}
	// horizontal lines: between row r-1 and r
	for (let r = area.firstRow; r <= area.lastRow + 1; r++) {
		for (let c = area.firstCol; c <= area.lastCol; c++) {
			if (sameMerge(r - 1, c, r, c)) continue;
			const border = stronger(borderAt(r - 1, c, 'bottom'), borderAt(r, c, 'top'));
			if (border) pushSegment('h', border, round(x(c)), round(x(c + 1)), round(y(r)), frameOwner('h', r, c));
		}
	}
	// frame of each framed block, as CSS values per side
	for (const f of framed) {
		const sides = Object.entries(f.frame).filter(([, border]) => border);
		if (!sides.length) continue;
		f.block.frame = Object.fromEntries(
			sides.map(([side, border]) => [side, { thickness: BORDER_STYLES[border.style].width, style: BORDER_STYLES[border.style].css, color: border.color }])
		);
	}

	// Floating pictures, positioned relative to the area origin
	const allColumnWidths = [];
	for (let c = 0; c <= area.lastCol; c++) allColumnWidths.push(columnWidths[c]);
	const allRowHeights = [];
	for (let r = 0; r <= area.lastRow; r++) allRowHeights.push(rowHeights[r]);
	const sheetColX = cumulative(allColumnWidths);
	const sheetRowY = cumulative(allRowHeights);
	const images = readFloatingImages(pkg, sheetPart, sheetColX, sheetRowY, defaultColumnPt, defaultRowPt)
		.map((image) => ({
			...image,
			left: round(image.left - sheetColX[area.firstCol]),
			top: round(image.top - sheetRowY[area.firstRow]),
			width: round(image.width),
			height: round(image.height)
		}));

	// Page setup
	const pageSetup = child(sheet, 'pageSetup')?.attrs || {};
	const margins = child(sheet, 'pageMargins')?.attrs || {};
	const printOptions = child(sheet, 'printOptions')?.attrs || {};
	const [paperWidth, paperHeight] = PAPER_SIZES[Number(pageSetup.paperSize || 9)] || PAPER_SIZES[9];
	const landscape = pageSetup.orientation === 'landscape';
	const pageWidthMm = landscape ? paperHeight : paperWidth;
	const pageHeightMm = landscape ? paperWidth : paperHeight;
	const marginsIn = {
		top: Number(margins.top ?? 0.75),
		right: Number(margins.right ?? 0.7),
		bottom: Number(margins.bottom ?? 0.75),
		left: Number(margins.left ?? 0.7)
	};

	// Scale: "Fit to N pages wide by M tall" (only shrinks), else "Adjust to N%"
	const width = colX[colX.length - 1];
	const height = rowY[rowY.length - 1];
	let scale = Number(pageSetup.scale || 100) / 100;
	if (path(sheet, 'sheetPr', 'pageSetUpPr')?.attrs.fitToPage === '1') {
		const mmToPt = 72 / 25.4;
		const printableWidth = pageWidthMm * mmToPt - (marginsIn.left + marginsIn.right) * 72;
		const printableHeight = pageHeightMm * mmToPt - (marginsIn.top + marginsIn.bottom) * 72;
		const pagesWide = Number(pageSetup.fitToWidth ?? 1);
		const pagesTall = Number(pageSetup.fitToHeight ?? 1);
		scale = Math.min(
			1,
			pagesWide > 0 ? (printableWidth * pagesWide) / width : 1,
			pagesTall > 0 ? (printableHeight * pagesTall) / height : 1
		);
	}

	return {
		area: `${toCellRef(area.firstRow, area.firstCol)}:${toCellRef(area.lastRow, area.lastCol)}`,
		each: jxls?.each || null,
		width: round(width),
		height: round(height),
		columns: colX.map(round),
		rows: rowY.map(round),
		firstCol: area.firstCol,
		firstRow: area.firstRow,
		blocks,
		segments,
		images,
		page: {
			widthMm: pageWidthMm,
			heightMm: pageHeightMm,
			marginsIn,
			centerHorizontally: printOptions.horizontalCentered === '1' || printOptions.horizontalCentered === 'true',
			centerVertically: printOptions.verticalCentered === '1' || printOptions.verticalCentered === 'true',
			scale: Math.round(scale * 10000) / 10000
		}
	};
}
