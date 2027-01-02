import { describe, expect, it } from 'vitest';
import config from '../config.js';
import { currentView, frameAddress, inSelectedTheme, viewAddresses } from '../views.js';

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
		expect(frameAddress('/start-order/owlcms', 'A', { language: 'fr' })).toBe('/start-order/owlcms?fop=A&lang=fr&public=true');
		expect(frameAddress('https://example.org/a?b=c', 'A', { language: 'fr' })).toBe('https://example.org/a?b=c');
	});

	it('keeps the parameters that it has', () => {
		expect(frameAddress('/rankings/owlcms?fop=B&lang=es&public=false', 'A', { language: 'fr' })).toBe('/rankings/owlcms?fop=B&lang=es&public=false');
		expect(frameAddress(' /displays/publicStartList?token=x ', 'Platform 1')).toBe('/proxy/displays/publicStartList?token=x&fop=Platform+1');
	});

	it('has the theme for all the scoreboards, when there is one and the user did not change the address', () => {
		const defaults = Object.fromEntries(config.options.map((option) => [option.key, option.default]));
		expect(inSelectedTheme({ ...defaults, medalsUrl: '/medals/blue' }, config.options)).toEqual({
			...defaults, scoreboardUrl: '/start-order', startListUrl: '/start-list', medalsUrl: '/medals/blue'
		});
	});

	it('has the theme of the page when it has none, and is for the video stream as the page', () => {
		const options = { scoreboardUrl: '/rankings', startListUrl: '/start-list/blue', medalsUrl: '/displays/publicMedals', theme: 'blue', video: true, lang: 'fr' };
		expect(viewAddresses(options, 'A')).toEqual({
			scoreboard: '/rankings?fop=A&lang=fr&theme=blue&video=true',
			startList: '/start-list/blue?fop=A&lang=fr&video=true',
			medals: '/proxy/displays/publicMedals?fop=A&video=true'
		});
		expect(viewAddresses({ scoreboardUrl: '/rankings', medalsUrl: '/displays/medals', public: true }, 'A')).toEqual({ scoreboard: '/rankings?fop=A&public=true', medals: '/proxy/displays/medals?fop=A&public=true' });
		expect(frameAddress('https://example.org/a', 'A', { theme: 'blue', video: true })).toBe('https://example.org/a');
	});

	it('has the grid of the page, or No Grid when the page is not for the public', () => {
		const addresses = { scoreboardUrl: '/rankings/blue', startListUrl: '/start-list/blue?public=true', medalsUrl: '/displays/medals' };
		expect(viewAddresses({ ...addresses, grid: true }, 'A')).toEqual({ scoreboard: '/rankings/blue?fop=A&grid=true', startList: '/start-list/blue?public=true&fop=A', medals: '/proxy/displays/medals?fop=A' });
		expect(viewAddresses({ ...addresses, public: false }, 'A')).toEqual({ scoreboard: '/rankings/blue?fop=A', startList: '/start-list/blue?public=true&fop=A', medals: '/proxy/displays/medals?fop=A' });
		// the choices on the card are these addresses
		const { inAddress, default: first } = config.subInstances;
		expect([first, inAddress]).toEqual(['public', { nogrid: { public: 'false' }, grid: { grid: 'true' }, public: {}, transparent: { video: 'true' } }]);
	});

	it('is not there for a view that is not used', () => {
		expect(viewAddresses({ scoreboardUrl: '/rankings', startListUrl: '', medalsUrl: '//example.org' }, 'A')).toEqual({ scoreboard: '/rankings?fop=A&public=true' });
	});
});
