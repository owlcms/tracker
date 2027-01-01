import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import AthletesGrid from '$lib/components/AthletesGrid.svelte';

const athlete = { fullName: 'A', snatchRank: '1', cleanJerkRank: '1', totalRank: '1', medalRank: '1', snatchRanks: ['1', '2', ''], cleanJerkRanks: ['1', '2', ''], medalRanks: ['1', '2', ''] };

/** the number of columns of a grid-template-columns */
const columnCount = (template) => template.replace(/repeat\((\d+), (var\([^)]*\))\)/g, (_, count, track) => Array(Number(count)).fill(track).join(' ')).trim().split(/\s+/).length;
const cells = (row) => (row.match(/class="cell /g) || []).length;
/** the columns that a header row takes, in order */
const headerColumns = (row) => [...row.matchAll(/grid-column: (\d+)(?: \/ span (\d+))?/g)].flatMap(([, start, span = 1]) => Array.from({ length: Number(span) }, (_, index) => Number(start) + index));

describe('the grid of the Mobile-Responsive style', () => {
	for (const ageGroups of [null, ['U15'], ['U15', 'U17', 'SR']]) {
		for (const showLiftRanks of [false, true]) {
			for (const score of [false, true]) {
				it(`has as many cells as columns: ${ageGroups || 'one rank'}${showLiftRanks ? ', lift ranks' : ''}${score ? ', score' : ''}`, () => {
					const rows = Object.fromEntries(['header-primary', 'header-secondary', 'data-row', 'leader-row'].map((name) => [name, null]));
					const count = ageGroups?.length || 1;
					const row = { ...athlete, snatchRanks: athlete.snatchRanks.slice(0, count), cleanJerkRanks: athlete.cleanJerkRanks.slice(0, count), medalRanks: athlete.medalRanks.slice(0, count) };
					const html = render(AthletesGrid, {
						props: {
							allAthletes: [row], showLeaders: true, hasLeaders: true,
							data: { ageGroups, leaders: [row], displaySettings: { showLiftRanks, hasMedalRank: true, showMedalScore: score, showMedalKgTop: score, showMedalKgUp: score } }
						}
					}).body;
					for (const part of html.split(/(?=class="grid-row )/)) for (const name of Object.keys(rows)) if (part.slice(0, 80).includes(name)) rows[name] = part;
					const columns = columnCount(/grid-template-columns: ([^;"]*)/.exec(html)[1]);
					expect(columns).toBe(17 + count + (showLiftRanks ? 2 * count : 0) + (score ? 3 : 0));
					expect([cells(rows['data-row']), cells(rows['leader-row'])]).toEqual([columns, columns]);
					expect(headerColumns(rows['header-primary'])).toEqual(Array.from({ length: columns }, (_, index) => index + 1));
					expect(headerColumns(rows['header-secondary']).at(-1)).toBe(columns);
				});
			}
		}
	}
});
