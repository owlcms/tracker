/**
 * The texts of the home page: their translation keys and their English.
 *
 * The translations come from OWLCMS when it connects. The English written here is used when a language has no translation
 * yet. `npm run translations` lists the texts that are missing from the translation sheet, or different there. The name and
 * the description of a card are in the config.js of its plugin; see cardKeys.
 */

/** the texts that only the tracker uses */
export const HOME_TEXTS = {
	'Tracker.Home.Connected': 'Connected · Platforms: {0}',
	'Tracker.Home.PluginErrors': 'Plugins with errors',
	'Tracker.Home.PreviousVersion': 'Using the previous version.',
	'Tracker.Home.Language': 'Language',
	'Tracker.Home.Open': 'Open',
	'Tracker.Home.Generate': 'Generate',
	'Tracker.Home.Options': 'Options',
	'Tracker.Home.EventSettingsHelp': 'Settings shared by all platforms',
	'Tracker.Home.New': 'New',
	'Tracker.Home.NewHelp': 'Create new settings, starting from the default files and values',
	'Tracker.Home.NewPrompt': 'Name of the new settings for {0}:',
	'Tracker.Home.Settings': 'Settings',
	'Tracker.Home.NoSettings': 'No settings yet',
	'Tracker.Home.ManagedByPlugin': 'Settings are managed by the plugin itself.',
	'Tracker.Home.PluginNoSettings': 'This plugin has no settings.',
	'Tracker.Home.PlatformRemoved': 'Platform {0} is not in OWLCMS',
	'Tracker.Home.Reset': 'Reset',
	'Tracker.Home.ResetHelp': 'Show the default values. They are used once you click {0}.',
	'Tracker.Home.CopyPlatformHelp': 'Save these settings for a new platform, before it is added in OWLCMS. You stay on platform {0}.',
	'Tracker.Home.CopyPlatformPrompt': 'Name of the new platform, exactly as it will be in OWLCMS:',
	'Tracker.Home.DeletePlatformHelp': 'Delete the settings of platform {0}',
	'Tracker.Home.DeletePlatformConfirm': 'Delete the settings of platform {0}? This cannot be undone.',
	'Tracker.Home.PdfDelay': 'Creating the PDF can take more than a minute.',
	'Tracker.Home.ReplaysFailed': 'Unable to open Replays: {0}',
	'Tracker.Home.SettingsMissing': 'These settings are no longer in the settings folder',
	// the options dialog
	'Tracker.Home.General': 'General',
	'Tracker.Home.Files': 'Files',
	'Tracker.Home.Yes': 'Yes',
	'Tracker.Home.No': 'No',
	'Tracker.Home.All': 'All',
	'Tracker.Home.None': 'None',
	'Tracker.Home.SelectedValue': 'Selected value',
	'Tracker.Home.NotDetected': '{0} (not detected)',
	'Tracker.Home.RefreshList': 'Refresh the list',
	'Tracker.Home.SaveDefaults': 'Save as Defaults',
	'Tracker.Home.SaveDefaultsHelp': 'Use these values from now on, for all platforms',
	'Tracker.Home.SaveHelp': 'Save these settings for {0}',
	'Tracker.Home.CopyAsNew': 'Copy As New',
	'Tracker.Home.CopyHelp': 'Save these settings and the files under a new name. You stay on {0}.',
	'Tracker.Home.CopyPrompt': 'Copy {0} as:',
	'Tracker.Home.CopyName': 'Copy of {0}',
	'Tracker.Home.CopyNameNumbered': 'Copy ({1}) of {0}',
	'Tracker.Home.Copied': '{0} was created. You are still editing {1}.',
	'Tracker.Home.DownloadHelp': 'Download the settings and the files of {0} as a zip file, to unpack in the settings folder of another tracker',
	'Tracker.Home.DeleteHelp': 'Delete {0}: its settings and its files',
	'Tracker.Home.DeleteConfirm': 'Delete {0}? Its settings and its files are deleted from this computer. This cannot be undone.',
	'Tracker.Home.UnsavedPassword': 'A changed password or token is used only once it is saved',
	'Tracker.Home.Upload': 'Upload',
	'Tracker.Home.DownloadFile': 'Download the file',
	'Tracker.Home.ReplaceFile': 'Replace by a file ({0})',
	'Tracker.Home.AnyType': 'any type',
	'Tracker.Home.Overwrite': 'A file named "{0}" already exists. Overwrite it?',
	'Tracker.Home.MoveUp': 'Move {0} up',
	'Tracker.Home.MoveDown': 'Move {0} down',
	'Tracker.Home.Remove': 'Remove {0}',
	'Tracker.Home.ChooseItem': 'Choose an item…',
	'Tracker.Home.InvalidList': 'Invalid {0}: {1}',
	// the themes, at the bottom of the standard scoreboards
	'Tracker.Home.ThemeForAll': 'Default Theme',
	'Tracker.Home.StyleForAll': 'Default Style',
	'Tracker.Home.ThemeForAll.help': 'Individual scoreboard settings can override the default theme and style.',
	'Tracker.Option.action.createTheme': 'New Theme',
	'Tracker.Option.action.createTheme.prompt': 'Name of the new theme:',
	'Tracker.Option.action.createTheme.help': 'Make a theme of your own, which starts the same as the one selected. All the scoreboards can use it.',
	'Tracker.Home.ThemeStart': 'Start from',
	'Tracker.Home.OpenThemes': 'Open Themes Directory',
	'Tracker.Home.ThemesToUpdate': 'The OWLCMS scoreboards have changed since these themes were made: {0}. To update a theme, start an AI agent in its folder and tell it to follow the update instructions in AGENTS.md.',
	// what the notifications say
	'Tracker.Home.ActionDone': 'Done',
	'Tracker.Home.ActionFailed': 'This could not be done',
	'Tracker.Home.ErrorMessage': 'Error: {0}',
	'Tracker.Home.UploadFailed': 'Upload failed: {0}',
	'Tracker.Home.DownloadStarted': 'Download started',
	'Tracker.Home.ProtocolMismatch': 'Protocol version mismatch',
	'Tracker.Home.ProtocolReceived': 'Received: {0}',
	'Tracker.Home.ProtocolRequired': 'Required: {0} or later',
	'Tracker.Home.Dismiss': 'Dismiss the notification'
};

/** the message shown while waiting for OWLCMS: its translations are also in the tracker, in server/waiting-texts.json */
export const WAITING_KEY = 'Tracker.WaitingForData';

/** the texts that OWLCMS already has */
export const OWLCMS_TEXTS = {
	[WAITING_KEY]: 'Waiting for competition data...',
	'Plugins_Menu': 'Plug-ins',
	'Platform': 'Platform',
	'SelectPlatform': 'Select Platform',
	'Access.Grant.AllPlatforms': 'All platforms',
	'Save': 'Save',
	'Apply': 'Apply',
	'Cancel': 'Cancel',
	'Close': 'Close',
	'Delete': 'Delete',
	'Download': 'Download',
	'Add': 'Add',
	'ColorScheme.Light': 'Light Mode',
	'About': 'About',
	'ColorScheme.Dark': 'Dark Mode'
};

/** the sections. The keys that do not start with Tracker.Category are those of OWLCMS, or of a card */
export const CATEGORY_TEXTS = {
	'standard': { key: 'Tracker.Category.standard', english: 'Standard Scoreboards' },
	'jury': { key: 'Jury', english: 'Jury' },
	'team': { key: 'Tracker.Category.team', english: 'Team Scoreboards' },
	'attempt-information': { key: 'Tracker.Category.attempt-information', english: 'Attempt Information' },
	'documents': { key: 'Documents.Title', english: 'Documents' },
	'remote-control': { key: 'Tracker.Category.remote-control', english: 'Remote Control' },
	'video': { key: 'Tracker.Category.video', english: 'Video' },
	'checkpoints': { key: 'Tracker.Card.checkpoints.name', english: 'Checkpoints' }
};

/** The keys of a card, from the name of the folder of its plugin. `nameKey` in config.js is for a name that OWLCMS already has. */
export function cardKeys(type, config = {}) {
	return {
		name: config.nameKey || `Tracker.Card.${type}.name`,
		description: `Tracker.Card.${type}.description`
	};
}

/** put the values in a text that has {0}, {1}... */
export function fillText(text, ...values) {
	return String(text).replace(/\{(\d+)\}/g, (placeholder, index) => (index in values ? String(values[index]) : placeholder));
}

// written from right to left. The style sheets that come from OWLCMS are made for it.
const RIGHT_TO_LEFT = ['ar', 'he'];

/** The direction of a page in a language, for the dir attribute */
export const textDirection = (language) => (RIGHT_TO_LEFT.includes(String(language || '').split(/[-_]/)[0].toLowerCase()) ? 'rtl' : 'ltr');

/**
 * A sentence that is still in English on a page written from right to left: the browser would put its period at the left. It is
 * marked as reading from left to right. A name or a value, which does not end as a sentence does, is left as it is.
 */
export function readingOrder(text, language) {
	if (textDirection(language) !== 'rtl' || typeof text !== 'string') return text;
	const english = /[.!?…:]\s*$/.test(text) && !/[\u0590-\u08FF]/.test(text);
	return english ? `\u2066${text}\u2069` : text;
}
