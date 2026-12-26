/**
 * Credentials Default: the standard extension of credentials-core, with the standard templates.
 *
 * It is part of the build, so its templates can be downloaded but not changed. "Copy as new plugin" puts a copy in the
 * plugins folder, which has its own templates. The options and the page come from credentials-core.
 */

import coreConfig from '../credentials-core/config.js';

const READ_ONLY_ACTIONS = ['downloadTemplate', 'downloadBackground'];

export default {
	name: 'Credentials (default)',
	description: 'Accreditation badges for athletes, coaches and officials, laid out from Excel templates and filled from the competition data.',
	delegateTo: 'documents/credentials-core',
	options: coreConfig.options
		.filter((option) => option.actions)
		.map(({ key, actions }) => ({ key, actions: actions.filter(({ action }) => READ_ONLY_ACTIONS.includes(action)) }))
};
