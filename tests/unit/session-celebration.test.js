import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/server/theme-assets.js', () => ({ themeAsset: (theme, name) => (name === 'background' ? null : `/themes/${theme}/assets/${name}.mp4`) }));
import { competitionHub } from '../../src/lib/server/competition-hub.js';
import { celebrationFor, withWords } from '../../src/plugins/session-views/celebration.js';

const picture = '<text data-width="1300" x="960" y="496" data-y-alone="560" font-size="152">Lorem Good</text>'
	+ '<text data-width="1300" x="960" y="668" font-size="114">Lorem Good (second)</text>';

describe('the words of an animated celebration', () => {
	it('are those of OWLCMS, in one language', () => {
		expect(withWords(picture, 'Lorem Good', 'Réussi')).toBe('<text data-width="1300" x="960" y="560" data-y-alone="560" font-size="152">Réussi</text>');
	});
	it('are made smaller when they are too wide, and cannot add to the picture', () => {
		expect(withWords(picture, 'Lorem Good', 'A very long text for a lift')).toMatch(/font-size="(?!152)\d+"/);
		expect(withWords(picture, 'Lorem Good', '<g>')).toContain('&#60;g&#62;</text>');
	});
});

describe('what is celebrated', () => {
	const decision = { decisionEventType: 'FULL_DECISION', decisionsVisible: 'true', d1: 'true', d2: 'true', d3: 'false', fullName: 'A' };
	const celebrationWith = (update) => {
		vi.spyOn(competitionHub, 'getFopUpdate').mockReturnValue({ ...decision, ...update });
		return celebrationFor('A', { theme: 'club' });
	};
	it('is the new record when the updates say there is one', () => {
		expect(celebrationWith({ recordKind: 'attempt' }).kind).toBe('goodLift');
		expect(celebrationWith({ recordKind: 'new' }).src).toBe('/local/css/club/assets/newRecord.mp4');
	});
	it('is the new record as soon as a record attempt is a good lift', () => {
		const decided = (recordKind) => competitionHub.emit('decision', { fop: 'A', decision: { type: 'FULL_DECISION', recordKind } });
		decided('attempt');
		expect(celebrationWith({}).kind).toBe('newRecord');
		expect(celebrationWith({ d1: 'false', d2: 'false' }).kind).toBe('noLift');
		// the next athlete attempts a record while a decision without one is still shown
		decided('none');
		expect(celebrationWith({ recordKind: 'attempt' }).kind).toBe('goodLift');
	});
	it('does not change with the athlete who is next', () => {
		expect(celebrationWith({ fullName: 'B' })).toEqual(celebrationWith({}));
	});
});
