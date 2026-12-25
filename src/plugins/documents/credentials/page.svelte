<script>
	import { appendPdfTimestamp } from '$lib/pdf-filenames.js';
	import { sheetGeometry } from './page-layouts.js';

	export let data = {};

	// one layout per template used; the badge spaces depend on the paper layout only,
	// the scale on the template
	$: layouts = data.layouts || [];
	$: sheet = sheetGeometry(data.pageLayout, 1, 1);
	$: scales = layouts.map((layout) => sheetGeometry(data.pageLayout, layout.width, layout.height).scale);
	$: sheets = chunk(data.badges || [], sheet.perSheet);
	$: pageTitle = appendPdfTimestamp('Credentials');
	$: pageRule = `<style>@page { size: ${sheet.widthMm}mm ${sheet.heightMm}mm; margin: 0; }</style>`;

	function chunk(items, size) {
		const groups = [];
		for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
		return groups;
	}

	function spaceCss(space) {
		return `left: ${space.left}mm; top: ${space.top}mm; width: ${space.width}mm; height: ${space.height}mm;`;
	}

	function cutCss(cut) {
		const left = Math.min(cut.x1, cut.x2);
		const top = Math.min(cut.y1, cut.y2);
		if (cut.y1 === cut.y2) return `left: ${left}mm; top: ${top}mm; width: ${Math.abs(cut.x2 - cut.x1)}mm; border-top-width: 0.5pt;`;
		return `left: ${left}mm; top: ${top}mm; height: ${Math.abs(cut.y2 - cut.y1)}mm; border-left-width: 0.5pt;`;
	}

	function columnName(index) {
		let name = '';
		for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
			name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
		}
		return name;
	}

	function segmentCss(s) {
		const half = s.thickness / 2;
		if (s.orientation === 'v') {
			return `left: ${s.at - half}pt; top: ${s.start - half}pt; height: ${s.end - s.start + s.thickness}pt; border-left: ${s.thickness}pt ${s.style} ${s.color};`;
		}
		return `top: ${s.at - half}pt; left: ${s.start - half}pt; width: ${s.end - s.start + s.thickness}pt; border-top: ${s.thickness}pt ${s.style} ${s.color};`;
	}

	function boxCss(b) {
		return `left: ${b.left}pt; top: ${b.top}pt; width: ${b.width}pt; height: ${b.height}pt;`;
	}

	/**
	 * Reduce a text that does not fit its cell, by half points.
	 * - shrink to fit: shrink on one line down to 2/3 of the template size; if the
	 *   text still does not fit, wrap it and continue as below
	 * - wrap text: shrink the wrapped text until it fits the cell height, down to
	 *   half the template size
	 */
	function fitText(node, params) {
		async function fit() {
			const { fit: mode, fontSize } = params;
			node.style.fontSize = '';
			node.classList.toggle('wrap', mode === 'wrap');
			if (!mode) return;
			await document.fonts.ready;
			const cell = node.parentElement;
			const tooWide = () => node.offsetWidth > cell.clientWidth;
			const tooHigh = () => node.offsetHeight > cell.clientHeight || node.scrollWidth > cell.clientWidth;
			let size = fontSize;
			const setSize = (value) => {
				size = value;
				node.style.fontSize = `${size}pt`;
			};
			if (mode === 'shrink') {
				while (tooWide() && size > (fontSize * 2) / 3) setSize(size - 0.5);
				if (!tooWide()) return;
				node.classList.add('wrap');
			}
			while (tooHigh() && size > fontSize / 2) setSize(size - 0.5);
		}
		fit();
		return {
			update(newParams) {
				params = newParams;
				fit();
			}
		};
	}

	function frameCss(frame) {
		if (!frame) return '';
		return Object.entries(frame)
			.map(([side, f]) => `border-${side}: ${f.thickness}pt ${f.style} ${f.color};`)
			.join(' ');
	}

	/**
	 * Scale a picture to fit its cell without distortion, its frame (the cell
	 * borders) included, once its natural size is known.
	 */
	function fitPicture(node, params) {
		function fit() {
			const { width, height, frame } = params;
			const horizontal = (frame?.left?.thickness || 0) + (frame?.right?.thickness || 0);
			const vertical = (frame?.top?.thickness || 0) + (frame?.bottom?.thickness || 0);
			const { naturalWidth, naturalHeight } = node;
			if (!naturalWidth || !naturalHeight) return;
			const scale = Math.min((width - horizontal) / naturalWidth, (height - vertical) / naturalHeight);
			node.style.width = `${naturalWidth * scale + horizontal}pt`;
			node.style.height = `${naturalHeight * scale + vertical}pt`;
			node.style.visibility = 'visible';
		}
		node.addEventListener('load', fit);
		if (node.complete) fit();
		return {
			update(newParams) {
				params = newParams;
				fit();
			},
			destroy() {
				node.removeEventListener('load', fit);
			}
		};
	}
</script>

<svelte:head>
	<title>{pageTitle}</title>
	{@html pageRule}
</svelte:head>

{#if data.status === 'ready'}
	{#if data.errors?.length}
		<ul class="errors">
			{#each data.errors as error}
				<li>{error}</li>
			{/each}
		</ul>
	{/if}
	{#if !data.badges?.length}
		<p class="message">{data.message}</p>
	{/if}
	<div class="pages">
		{#each sheets as sheetBadges, sheetIndex (sheetIndex)}
		<section class="page" style="width: {sheet.widthMm}mm; height: {sheet.heightMm}mm;">
			{#each sheetBadges as badge, i (badge.key)}
			{@const layout = layouts[badge.layout]}
			{@const scale = scales[badge.layout]}
			<div class="space" style={spaceCss(sheet.spaces[i])}>
			<div class="scaled" style="width: {layout.width * scale}pt; height: {layout.height * scale}pt;">
			<div class="card" style="width: {layout.width}pt; height: {layout.height}pt; transform: scale({scale});">
				{#if data.background}
					<!-- a picture and not a CSS background, which browsers may leave out when printing -->
					<img class="background" src={data.background} alt="" />
				{/if}
				{#each layout.blocks as block (block.range)}
					{@const value = badge.values[block.range] || block}
					<div class="cell" style="{boxCss(block)} {block.css}" title={block.range}>
						{#if badge.values[block.range]?.image}
							<img
								class="picture"
								src={value.image}
								alt={block.range}
								style={frameCss(block.frame)}
								use:fitPicture={{ width: block.width, height: block.height, frame: block.frame }}
							/>
						{:else if value.image}
							<img class="cell-image" src={value.image} alt={block.range} />
						{:else if value.text}
							<span style={block.textCss} use:fitText={{ fit: block.fit, fontSize: block.fontSize, text: value.text }}
								>{value.text}</span
							>
						{/if}
					</div>
				{/each}

				{#each layout.images as image, i (i)}
					<img class="floating" src={image.src} alt={image.description || image.name} style={boxCss(image)} />
				{/each}

				{#each layout.segments as segment, i (i)}
					<!-- the border of a picture cell is drawn around the picture, and not at all without a picture -->
					{#if !(segment.frame && badge.values[segment.frame]?.isPicture)}
						<div class="line" style={segmentCss(segment)}></div>
					{/if}
				{/each}

				{#if data.showGrid}
					{#each layout.columns as x, c (c)}
						<div class="grid-v" style="left: {x}pt;"></div>
					{/each}
					{#each layout.rows as y, r (r)}
						<div class="grid-h" style="top: {y}pt;"></div>
					{/each}
					{#each layout.rows.slice(0, -1) as y, r (r)}
						{#each layout.columns.slice(0, -1) as x, c (c)}
							<span class="grid-label" style="left: {x}pt; top: {y}pt;">
								{columnName(layout.firstCol + c)}{layout.firstRow + r + 1}
							</span>
						{/each}
					{/each}
				{/if}
			</div>
			</div>
			</div>
			{/each}

			{#if data.cutMarks}
				{#each sheet.cuts as cut, i (i)}
					<div class="cut" class:dashed={sheet.dashedCuts} style={cutCss(cut)}></div>
				{/each}
			{/if}
		</section>
		{/each}
	</div>
{:else if data.status === 'error' || data.status === 'no_data'}
	<p class="message">{data.message}</p>
{:else}
	<p class="message">Loading…</p>
{/if}

<style>
	:global(body) {
		margin: 0;
		background: #e5e5e5;
	}

	.pages {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8mm;
		padding: 8mm 0;
	}

	.page {
		position: relative;
		box-sizing: border-box;
		/* print the cell fills (banners) even when the browser omits backgrounds */
		-webkit-print-color-adjust: exact;
		print-color-adjust: exact;
		overflow: hidden;
		background: white;
		box-shadow: 0 1px 6px rgba(0, 0, 0, 0.3);
	}

	.space {
		position: absolute;
		display: flex;
		justify-content: center;
		align-items: center;
	}

	.scaled {
		flex: none;
	}

	.cut {
		position: absolute;
		width: 0;
		height: 0;
		border: 0 solid #333;
	}

	.cut.dashed {
		border-style: dashed;
		border-color: #999;
	}

	.card {
		position: relative;
		transform-origin: top left;
		color: black;
	}

	.background {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.cell {
		position: absolute;
		box-sizing: border-box;
		display: flex;
		overflow: visible;
		line-height: 1.2;
	}

	.cell-image {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.cell :global(.wrap) {
		max-width: 100%;
		white-space: pre-wrap;
		overflow-wrap: break-word;
	}

	.picture {
		box-sizing: border-box;
		flex: none;
		visibility: hidden;
	}

	.floating {
		position: absolute;
		object-fit: fill;
	}

	.line {
		position: absolute;
		width: 0;
		height: 0;
	}

	.grid-v,
	.grid-h {
		position: absolute;
		border: 0 dotted rgba(0, 120, 255, 0.6);
	}

	.grid-v {
		top: 0;
		bottom: 0;
		border-left-width: 0.5pt;
	}

	.grid-h {
		left: 0;
		right: 0;
		border-top-width: 0.5pt;
	}

	.grid-label {
		position: absolute;
		font: 6pt sans-serif;
		color: rgba(0, 120, 255, 0.8);
		padding: 0.5pt 1pt;
	}

	.message {
		font-family: sans-serif;
		padding: 2em;
	}

	.errors {
		margin: 0;
		padding: 0.5em 2em;
		background: #fff3cd;
		color: #7a4b00;
		font: 10pt sans-serif;
	}

	@media print {
		:global(body) {
			background: white;
		}

		.pages {
			display: block;
			padding: 0;
		}

		.errors {
			display: none;
		}

		.page {
			box-shadow: none;
			break-after: page;
		}

		.page:last-child {
			break-after: auto;
		}
	}
</style>
