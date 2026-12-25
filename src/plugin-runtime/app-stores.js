// $app/stores, for the drop-in plugins: a page has one address, and the tracker loads it again when it changes
import { readable } from 'svelte/store';

export const page = readable({ url: new URL(location.href), params: {}, route: { id: null }, data: {}, status: 200, error: null, form: null, state: {} });
export const navigating = readable(null);
export const updated = readable(false);
