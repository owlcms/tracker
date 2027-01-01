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
		expect(frameAddress('/displays/publicMedals', 'A', 'fr')).toBe('/proxy/displays/publicMedals?fop=A');
		expect(frameAddress('/start-order/public', 'A', 'fr')).toBe('/start-order/public?fop=A&lang=fr');
		expect(frameAddress('https://example.org/a?b=c', 'A', 'fr')).toBe('https://example.org/a?b=c');
	});

	it('keeps the parameters that it has', () => {
		expect(frameAddress('/rankings/public?fop=B&lang=es&showLeaders=true', 'A', 'fr')).toBe('/rankings/public?fop=B&lang=es&showLeaders=true');
		expect(frameAddress(' /displays/publicStartList?token=x ', 'Platform 1')).toBe('/proxy/displays/publicStartList?token=x&fop=Platform+1');
	});

	it('has the theme for all the scoreboards, when there is one and the user did not change the address', () => {
		const defaults = Object.fromEntries(config.options.map((option) => [option.key, option.default]));
		expect(inSelectedTheme({ ...defaults, medalsUrl: '/medals/grid' }, config.options)).toEqual({
			...defaults, scoreboardUrl: '/start-order', startListUrl: '/start-list', medalsUrl: '/medals/grid'
		});
	});

	it('is not there for a view that is not used', () => {
		expect(viewAddresses({ scoreboardUrl: '/rankings', startListUrl: '', medalsUrl: '//example.org' }, 'A')).toEqual({ scoreboard: '/rankings?fop=A' });
	});
});
