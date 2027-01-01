export function isOptionVisible(option, values) {
	if (!option.visibleWhen) return true;
	return Object.entries(option.visibleWhen).every(([key, expected]) => (Array.isArray(expected) ? expected.includes(values?.[key]) : values?.[key] === expected));
}
