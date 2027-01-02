import { describe, expect, it } from 'vitest';
import config from '../config.js';
import { currentView, frameAddress, viewAddresses, withoutExpiry } from '../views.js';

const during = (fields) => currentView({ fopState: 'BREAK', sessionName: '1', ...fields }, fields.breakTimer);

describe('the view of the public', () => {
	it('is the start list until the countdown to the first snatch', () => {
		const running = { state: 'running', visible: true, timeRemaining: 60000 };
		expect(during({ breakType: 'BEFORE_INTRODUCTION', breakTimer: running })).toBe('startList');
		expect(during({ breakType: 'FIRST_SNATCH', ceremonyType: 'INTRODUCTION' })).toBe('startList');
		expect(during({ breakType: 'FIRST_SNATCH' })).toBe('startList');
		expect(during({ breakType: 'FIRST_SNATCH', breakTimer: running })).toBe('scoreboard');
	});

	it('is the scoreboard during the session, the other breaks, and when there is no session', () => {
		expect(currentView({ fopState: 'CURRENT_ATHLETE_DISPLAYED', sessionName: '1' })).toBe('scoreboard');
		expect(during({ breakType: 'FIRST_CJ' })).toBe('scoreboard');
		expect(during({ breakType: 'GROUP_DONE' })).toBe('scoreboard');
		expect(during({ breakType: 'BEFORE_INTRODUCTION', sessionName: '' })).toBe('scoreboard');
		expect(currentView(null)).toBe('scoreboard');
	});

	it('is the medals during the ceremony, and no longer', () => {
		expect(during({ breakType: 'GROUP_DONE', ceremonyType: 'MEDALS' })).toBe('medals');
		// the medals of the previous session
		expect(during({ breakType: 'BEFORE_INTRODUCTION', ceremonyType: 'MEDALS' })).toBe('medals');
		expect(during({ breakType: 'GROUP_DONE', ceremonyType: 'MEDALS', ceremonyEventType: 'ceremonyDone' })).toBe('scoreboard');
	});
});

describe('the address of a view', () => {
	it('is in OWLCMS for /displays, and in the tracker for the others', () => {
		expect(frameAddress('/displays/publicMedals', 'A', { language: 'fr' })).toBe('/proxy/displays/publicMedals?fop=A');
		expect(frameAddress('/start-order', 'A', { language: 'fr' })).toBe('/start-order?fop=A&lang=fr');
		expect(frameAddress('https://example.org/a?b=c', 'A', { language: 'fr', theme: 'blue', style: 'transparent' })).toBe('https://example.org/a?b=c');
	});

	it('keeps the parameters that it has', () => {
		const look = { language: 'fr', theme: 'blue', style: 'public' };
		expect(frameAddress('/rankings?fop=B&lang=es&theme=owlcms&grid=true', 'A', look)).toBe('/rankings?fop=B&lang=es&theme=owlcms&grid=true');
		expect(frameAddress('/rankings?style=nogrid', 'A', look)).toBe('/rankings?style=nogrid&fop=A&lang=fr&theme=blue');
		expect(frameAddress(' /displays/publicStartList?token=x ', 'Platform 1')).toBe('/proxy/displays/publicStartList?token=x&fop=Platform+1');
	});

	it('has the theme and the style of the page, except for an instance, which can have its own', () => {
		const defaults = Object.fromEntries(config.options.map((option) => [option.key, option.default]));
		expect(viewAddresses({ ...defaults, theme: 'owlcms', style: 'public', medalsUrl: '/medals/blue', lang: 'fr' }, 'A')).toEqual({
			scoreboard: '/start-order?fop=A&lang=fr&theme=owlcms&style=public', startList: '/start-list?fop=A&lang=fr&theme=owlcms&style=public', medals: '/medals/blue?fop=A&lang=fr'
		});
		// the theme that adapts to the screen has no styles
		expect(viewAddresses({ ...defaults, theme: 'responsive', style: '', lang: 'fr' }, 'A')).toEqual({
			scoreboard: '/start-order?fop=A&lang=fr&theme=responsive', startList: '/start-list?fop=A&lang=fr&theme=responsive', medals: '/medals?fop=A&lang=fr&theme=responsive'
		});
	});

	it('is transparent on the video stream, also for an instance and for OWLCMS', () => {
		const options = { scoreboardUrl: '/rankings', startListUrl: '/start-list/blue', medalsUrl: '/displays/publicMedals', theme: 'blue', style: 'transparent', lang: 'fr' };
		expect(viewAddresses(options, 'A')).toEqual({
			scoreboard: '/rankings?fop=A&lang=fr&theme=blue&style=transparent', startList: '/start-list/blue?fop=A&lang=fr&style=transparent', medals: '/proxy/displays/publicMedals?fop=A&video=true'
		});
	});

	it('is for the public in OWLCMS too, which has its own setting for the grid', () => {
		const inOwlcms = (style) => frameAddress('/displays/medals', 'A', { theme: 'owlcms', style });
		expect(['nogrid', 'grid', 'public'].map(inOwlcms)).toEqual(['/proxy/displays/medals?fop=A', '/proxy/displays/medals?fop=A', '/proxy/displays/medals?fop=A&public=true']);
	});

	it('never expires when the page does not, in the tracker', () => {
		expect(withoutExpiry({ scoreboard: '/start-order?fop=A', startList: '/start-list', medals: '/proxy/displays/medals?fop=A' })).toEqual({
			scoreboard: '/start-order?fop=A&noExpiry=true', startList: '/start-list?noExpiry=true', medals: '/proxy/displays/medals?fop=A'
		});
		expect(withoutExpiry({ scoreboard: '/rankings?noExpiry=false', medals: 'https://example.org/a' })).toEqual({ scoreboard: '/rankings?noExpiry=false', medals: 'https://example.org/a' });
		expect(withoutExpiry(undefined)).toEqual({});
	});

	it('is not there for a view that is not used', () => {
		expect(viewAddresses({ scoreboardUrl: '/rankings', startListUrl: '', medalsUrl: '//example.org' }, 'A')).toEqual({ scoreboard: '/rankings?fop=A' });
	});
});
