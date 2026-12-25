// Shows the page of a drop-in plugin, with the copy of Svelte that all drop-ins share.
import { mount, unmount } from 'svelte';
import PluginHost from './PluginHost.svelte';

export function mountPlugin(Component, target, initial) {
	const host = mount(PluginHost, { target, props: { Component, initial } });
	return { update: host.update, destroy: () => unmount(host) };
}
