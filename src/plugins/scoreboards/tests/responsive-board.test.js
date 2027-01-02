import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/stores', async () => {
	const { readable } = await import('svelte/store');
	return { page: readable({ url: new URL('http://tracker.test/medals') }) };
});

import ResponsiveMedals from '$lib/components/ResponsiveMedals.svelte';
import ResponsiveStartList from '$lib/components/ResponsiveStartList.svelte';
import { medalRows } from '$lib/responsive-board.js';

const lift = (liftStatus, stringValue) => ({ liftStatus, stringValue });
/** a row as the boards of OWLCMS have it: see boardRow */
const medalist = (startNumber, medals) => ({
	startNumber, fullName: `NAME${startNumber}, A`, category: 'SR F 58', yearOfBirth: '2000', teamName: 'CAN', flagURL: "<img src='/local/flags/CAN%27.svg'>",
	sattempts: [lift('good', '80'), lift('fail', '(85)'), lift('fail', '-')], cattempts: [lift('good', '100'), lift('empty', ''), lift('empty', '')],
	bestSnatch: '80', bestCleanJerk: '100', total: '180', snatchRank: '1', cleanJerkRank: '2', medalRank: '1', ...medals
});
const categories = [
	{ categoryName: 'U17 F 58', leaders: [medalist(1, { snatchMedal: '', cleanJerkMedal: '', medalHighlight: 'medal1' })] },
	{ categoryName: 'SR F 58', leaders: [medalist(2, { snatchMedal: 'medal1', cleanJerkMedal: 'medal2', medalHighlight: 'medal3' })] }
];
const text = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the medals in the Mobile-Responsive theme', () => {
	it('are the rows of the board of OWLCMS, under the name of each category', () => {
		const rows = medalRows(categories);
		expect(rows.map((row) => row.title ?? row.fullName ?? 'space')).toEqual(['U17 F 58', 'NAME1, A', 'space', 'SR F 58', 'NAME2, A']);
		expect(rows[1].flagUrl).toBe('/local/flags/CAN%27.svg');
		expect(rows[1].sattempts).toEqual([lift('good', '80'), lift('bad', '85'), lift('bad', '-')]);
		expect(medalRows(undefined)).toEqual([]);
	});

	it('have the title, the lifts, and the medals that were won', () => {
		const board = { properties: { displayTitle: 'Medals', groupDescription: 'Session 2', competitionName: 'Test Meet', medalCategories: categories, showLiftRanks: true } };
		const html = render(ResponsiveMedals, { props: { data: { board, headers: { total: 'Total' } } } }).body;
		expect(text(html)).toMatch(/Medals Session 2 Test Meet .*U17 F 58 1 NAME1, A .*80 \(85\) - 80 1 100 - - 100 2 180 1 SR F 58/);
		expect([...html.matchAll(/class="cell rank ([^"]*)"/g)].map(([, classes]) => /medal\d/.exec(classes)?.[0] ?? '')).toEqual(['', '', 'medal1', 'medal1', 'medal2', 'medal3']);
	});

	it('say why there are none before OWLCMS is connected', () => {
		expect(text(render(ResponsiveMedals, { props: { data: { status: 'waiting', message: 'Waiting for OWLCMS' } } }).body)).toContain('Waiting for OWLCMS');
	});
});

describe('the start list in the Mobile-Responsive theme', () => {
	const row = (startNumber) => ({ ...medalist(startNumber), bodyWeight: '57.50', entryTotal: '170' });
	const data = { board: { properties: {
		t: { StartList: 'Start List', Start: 'Start', Name: 'Name', Category: 'Cat.', Birth: 'Born', BodyWeight: 'B.W.', Team: 'Team', EntryTotal: 'Entry&nbsp;Total' },
		groupDescription: 'Session 1', athletes: [{ isSpacer: true }, row(1), { isSpacer: true }, row(2)]
	} } };

	it('has the athletes with their entry total, and a space between the categories only', () => {
		const html = render(ResponsiveStartList, { props: { data } }).body;
		expect(text(html)).toMatch(/Start List Session 1 .*Start Name Cat\. Born Team Entry&nbsp;Total 1 NAME1, A SR F 58 2000 CAN 170 2 NAME2, A/);
		expect(html.match(/class="spacer/g)).toHaveLength(1);
		expect(text(html)).not.toContain('57.50');
		const weighed = { board: { properties: { ...data.board.properties, showBodyWeight: true } } };
		expect(text(render(ResponsiveStartList, { props: { data: weighed } }).body)).toMatch(/B\.W\. .*57\.50/);
	});

	it('waits for the next session when there is none', () => {
		const waiting = { ...data, attemptBarClass: 'hide-because-null-session', headers: { waitingNextSession: 'Waiting for next session' } };
		const html = text(render(ResponsiveStartList, { props: { data: waiting } }).body);
		expect(html).toContain('Waiting for next session');
		expect(html).not.toContain('NAME1');
	});
});
