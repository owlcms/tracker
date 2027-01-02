import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const opened = [];
class FakeEventSource {
	static CONNECTING = 0;
	static OPEN = 1;
	static CLOSED = 2;
	constructor(address) {
		this.address = address;
		this.readyState = FakeEventSource.OPEN;
		opened.push(this);
	}
	close() { this.readyState = FakeEventSource.CLOSED; }
	receive(message) { this.onmessage({ data: JSON.stringify(message) }); }
}

const topWindow = () => {
	const window = { addEventListener: () => {} };
	window.parent = window;
	return window;
};
const frameIn = (parent) => {
	const listeners = {};
	return { parent, addEventListener: (type, listener) => { listeners[type] = listener; }, leave: () => listeners.pagehide?.() };
};
/** the module of one page: each page has its own */
async function page(window) {
	vi.resetModules();
	const client = await import('../../src/lib/sse-client.js');
	const run = (work) => { vi.stubGlobal('window', window); return work(client); };
	return { run };
}

describe('the live connection of a page in a frame', () => {
	let outer;
	let outerWindow;
	const atOuter = [];
	beforeEach(async () => {
		opened.length = 0;
		atOuter.length = 0;
		vi.stubGlobal('EventSource', FakeEventSource);
		vi.spyOn(console, 'log').mockImplementation(() => {});
		outerWindow = topWindow();
		outer = await page(outerWindow);
		outer.run((client) => { client.connectSSE('en', 'A'); client.subscribeSSE((message) => atOuter.push(message.type)); });
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('is that of the page around it, for the same platform', async () => {
		const window = frameIn(outerWindow);
		const inner = await page(window);
		const received = [];
		inner.run((client) => { client.connectSSE('fr', 'A'); client.subscribeSSE((message) => received.push(message.type)); });
		expect(opened).toHaveLength(1);
		expect(inner.run((client) => client.getClientId('A'))).toBe(outer.run((client) => client.getClientId()));
		opened[0].receive({ type: 'fop_update' });
		expect([atOuter, received]).toEqual([['fop_update'], ['fop_update']]);

		// neither pausing nor leaving the frame stops the page around it
		inner.run((client) => client.pauseSSEUntilVisible());
		window.leave();
		opened[0].receive({ type: 'timer' });
		expect([atOuter, received]).toEqual([['fop_update', 'timer'], ['fop_update']]);
		expect(opened[0].readyState).toBe(FakeEventSource.OPEN);
	});

	it('is its own for another platform', async () => {
		const inner = await page(frameIn(outerWindow));
		inner.run((client) => { client.connectSSE('en', 'B'); client.subscribeSSE(() => {}); });
		expect(opened.map(({ address }) => address.match(/fop=(\w)/)[1])).toEqual(['A', 'B']);
		expect(inner.run((client) => client.getClientId('B'))).not.toBe(outer.run((client) => client.getClientId()));
	});

	it('is its own when the page around is from another site', async () => {
		const inner = await page(frameIn({ get trackerFeed() { throw new Error('cross-origin'); } }));
		inner.run((client) => client.connectSSE('en', 'A'));
		expect(opened).toHaveLength(2);
	});
});
