/** For the options dialogs of the home page. */

/** Whether a value is given to the server. An empty text, choice or password is one: it replaces what is saved. */
export function isSent(option, value) {
	if (value === undefined || value === null) return false;
	return value !== '' || Boolean(option && option.type !== 'number');
}
