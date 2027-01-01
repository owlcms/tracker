/**
 * Generic Plugin Action API Endpoint
 * 
 * Dynamically routes action requests to plugin handlers.
 * Plugins export a `handleAction({ action, options, instance })` function in helpers.data.js
 * 
 * GET/POST: /api/plugin-action?plugin=remoteControl&action=status&...options
 * POST may carry the options as a JSON object body instead, which keeps secrets out of URLs.
 *
 * Handled here for every plugin: saveOptions, and for those that have instances, createInstance, copyInstance,
 * downloadInstance and deleteInstance (POST only). The new name is in instanceName. copyPlatform (POST only) saves
 * the values for a new platform, named platformName. deletePlatform (POST only) removes the settings of the platform `fop`,
 * when it is not in OWLCMS. createTheme (POST only) makes a theme for the scoreboards, named themeName, from the one that is the
 * value of the option `theme`. For the options that have `upload`,
 * listOptionFiles gives the files to choose from, and saveOptionFile (POST only) saves an uploaded one. All of these write
 * in the folder of the instance, never in that of the plugin.
 */

import { json } from '@sveltejs/kit';
import { scoreboardRegistry } from '$lib/server/scoreboard-registry.js';
import { createTheme } from '$lib/server/board-themes.js';
import { isBoardTheme } from '$lib/scoreboard-themes.js';
import { buildOptions } from '$lib/server/build-options.js';
import { optionFileChoices, saveOptionFile } from '$lib/server/plugin-files.js';
import { messageText } from '$lib/message-texts.js';
import { LANGUAGE_HEADER, translatedResult } from '$lib/server/plugin-texts.js';
import { LIST_FILES, SAVE_FILE } from '$lib/plugin-upload.js';

const FILE_ACTIONS = [LIST_FILES, SAVE_FILE];
const COPY_PLATFORM = 'copyPlatform';
const DELETE_PLATFORM = 'deletePlatform';
const CREATE_THEME = 'createTheme';
const INSTANCE_ACTIONS = ['createInstance', 'copyInstance', 'downloadInstance', 'deleteInstance'];

export async function GET({ url }) {
  // opening a link must not delete or replace anything
  const action = url.searchParams.get('action');
  if (['deleteInstance', COPY_PLATFORM, DELETE_PLATFORM, SAVE_FILE, CREATE_THEME].includes(action)) {
    return json({ success: false, error: 'post_required', message: `${action} requires POST` }, { status: 405 });
  }
  return handleRequest(url);
}

// JSON rather than a form body: SvelteKit refuses form posts whose Origin differs from the origin it computes, which
// adapter-node assumes is https unless ORIGIN is set, so form posts fail on a plain-http Tracker.
export async function POST({ url, request }) {
  const language = request.headers.get(LANGUAGE_HEADER);
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return handleRequest(url, url.searchParams, language);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, error: 'invalid_options' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ success: false, error: 'invalid_options' }, { status: 400 });
  }
  const searchParams = new URLSearchParams(url.searchParams);
  for (const [key, value] of Object.entries(body)) {
    if (key === 'plugin' || key === 'action' || (value !== null && typeof value === 'object')) {
      return json({ success: false, error: 'invalid_options' }, { status: 400 });
    }
    if (value !== undefined && value !== null) searchParams.set(key, String(value));
  }
  return handleRequest(url, searchParams, language);
}

/** `language`: that of the page, for what it shows to the user; without it, the texts are in English */
async function handleRequest(url, optionParams = url.searchParams, language = null) {
  let pluginName = url.searchParams.get('plugin');
  const action = url.searchParams.get('action') || 'status';

  if (!pluginName) {
    return json({
      success: false,
      error: 'missing_plugin',
      message: 'Plugin name is required. Example: ?plugin=remoteControl&action=status'
    }, { status: 400 });
  }

  // Initialize registry if needed
  await scoreboardRegistry.initialize();

  // the address of a plugin that comes with instances is that of the first one, except to make a new one
  if (action !== 'createInstance') pluginName = scoreboardRegistry.pageType(pluginName);

  // Get the plugin
  const scoreboard = scoreboardRegistry.getScoreboard(pluginName);
  if (!scoreboard) {
    return json({
      success: false,
      error: 'plugin_not_found',
      message: `Plugin "${pluginName}" not found`
    }, { status: 404 });
  }

  // Check if plugin has an action handler
  const hasThemes = scoreboard.config?.options?.some?.((option) => option.customThemes);
  const isGeneric = ['saveOptions', COPY_PLATFORM, DELETE_PLATFORM].includes(action) || (action === CREATE_THEME && hasThemes) || INSTANCE_ACTIONS.includes(action) || FILE_ACTIONS.includes(action);
  if (typeof scoreboard.handleAction !== 'function' && !isGeneric) {
    return json({
      success: false,
      error: 'no_action_handler',
      message: `Plugin "${pluginName}" does not support actions`
    }, { status: 400 });
  }

  // Build options: config defaults (base then extension) + URL overrides
  const options = buildOptions({
    scoreboard,
    url: { searchParams: optionParams },
    reservedKeys: new Set(['plugin', 'action']),
    registry: scoreboardRegistry
  });

  try {
    let result;

    if (action === 'saveOptions') {
      // Generic handler: persist supplied option values as defaults.
      // Available for every plugin that declares options (unless persistOptions: false).
      if (scoreboard.config?.persistOptions === false) {
        return json({
          success: false,
          error: 'save_disabled',
          message: `Plugin "${pluginName}" has persistOptions disabled`
        }, { status: 400 });
      }
      result = scoreboardRegistry.saveOptionDefaults(pluginName, options, options.fop || '');
      if (result.success) {
        result = {
          ...result,
          message: scoreboard.config.instanceOf ? messageText('Saved', scoreboard.config.instanceName) : messageText('DefaultsSaved', result.savedKeys.length),
          refreshRegistry: true,
          refreshData: true
        };
      } else {
        result = {
          ...result,
          message: result.message || messageText('DefaultsNotSaved', result.error)
        };
      }
    } else if (action === COPY_PLATFORM) {
      result = scoreboardRegistry.copyPlatform(pluginName, options.platformName, options);
      if (result.success) result = { ...result, refreshRegistry: true };
    } else if (action === DELETE_PLATFORM) {
      result = scoreboardRegistry.deletePlatform(pluginName, options.fop);
      if (result.success) result = { ...result, refreshRegistry: true };
    } else if (action === CREATE_THEME && hasThemes) {
      const { name, ...created } = isBoardTheme(options.theme) ? createTheme(options.themeName, options.theme) : { success: false, message: messageText('ThemeNeeded') };
      result = created.success ? { ...created, optionValues: { theme: name }, refreshData: true } : created;
    } else if (action === LIST_FILES) {
      result = { success: true, optionChoices: optionFileChoices(scoreboard) };
    } else if (action === SAVE_FILE) {
      result = await saveOptionFile(scoreboard, options);
    } else if (action === 'createInstance') {
      result = await scoreboardRegistry.createInstance(pluginName, options.instanceName);
    } else if (action === 'copyInstance') {
      result = await scoreboardRegistry.copyInstance(pluginName, options.instanceName, options, options.fop || '');
    } else if (action === 'downloadInstance') {
      result = scoreboardRegistry.downloadInstance(pluginName);
    } else if (action === 'deleteInstance') {
      result = await scoreboardRegistry.deleteInstance(pluginName);
    } else {
      result = await scoreboard.handleAction({ action, options });
    }

    if (result?.refreshRegistry === true) {
      const registryRefreshed = await scoreboardRegistry.reloadScoreboard(pluginName);
      result = {
        ...result,
        registryRefreshed
      };
    }
    
    // Handle binary responses (e.g., Excel files)
    if (result.binary === true && result.buffer && result.contentType && result.filename) {
      const buffer = Buffer.from(result.buffer, 'base64');
      return new Response(buffer, {
        headers: {
          'Content-Type': result.contentType,
          'Content-Disposition': `attachment; filename="${result.filename}"`,
          'Cache-Control': 'no-cache'
        }
      });
    }
    
    // Default JSON response
    return json(translatedResult(result, language, scoreboard.translations));
  } catch (error) {
    console.error(`[Plugin Action] Error in ${pluginName}.${action}:`, error);
    return json({
      success: false,
      error: 'action_failed',
      message: error.message
    }, { status: 500 });
  }
}
