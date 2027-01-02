<script>
  import '$lib/styles/lumo-ui.css';
  import { colorScheme, initColorScheme, toggleColorScheme } from '$lib/theme.js';
  import { browser } from '$app/environment';
  import { goto, invalidateAll } from '$app/navigation';
  import { onMount, tick } from 'svelte';
  import { openReplaysPage } from '$lib/replays-token.js';
  import { isOptionVisible } from '$lib/option-visibility.js';
  import { urlName } from '$lib/url-language.js';
  import { confirmReplace, returnedOptionValues, runUploadAction } from '$lib/plugin-upload.js';
  import UploadList from '$lib/components/UploadList.svelte';
  import OrderedList from '$lib/components/OrderedList.svelte';
  import {
    canAddInstance, chosenInstance, chosenSubInstance, copyName, defaultOf, emptyDialogReason, hasPlatformSettings, hasUnsavedChanges, instancesOf, isSent, keepsChoices, optionsInDialog, platformsToOpen,
    removedPlatforms, subInstancesOf, unsavedChoices, usesPlatforms, withoutScoreboards
  } from '$lib/plugin-instances.js';
  import { fillText } from '$lib/home-texts.js';
  import { keepWhileWaiting } from '$lib/home-page-data.js';

  // what the server sends, and what the page shows: when OWLCMS is disconnected, the page keeps what it has
  let received;
  export { received as data };
  let data = received;
  function show(next) {
    data = keepWhileWaiting(data, next);
  }
  $: show(received);

  // the texts of the page, in its language
  $: t = (key, ...values) => fillText(data.texts?.[key] ?? key, ...values);
  $: if (browser) document.documentElement.lang = data.language.replace(/_/g, '-');

  /** the choice is kept for the next time, and is in the address, so that the page can be refreshed or bookmarked */
  function chooseLanguage(language) {
    document.cookie = `tracker-language=${language}; path=/; max-age=31536000; SameSite=Lax`;
    const address = new URL(window.location.href);
    address.searchParams.delete('language');
    address.searchParams.set('lang', language);
    goto(address, { replaceState: true, keepFocus: true, noScroll: true });
  }
  
  // Store option selections per scoreboard type AND per FOP
  let scoreboardOptions = {};
  
  // Modal state
  let showModal = false;
  let modalScoreboard = null;
  let modalFop = null;
  let activeOptionTab = null;
  let modalGeneration = 0;

  // The settings (instance) chosen on the card of a plugin that has instances: { [card type]: instance type }. Kept in the browser.
  const CHOSEN_INSTANCES_KEY = 'tracker-chosen-instances';
  let chosenInstances = {};
  // The sub-instance chosen on the card, for the plugins that have some: { [card type]: name }. Kept in the browser too.
  // For a scoreboard, an instance is a theme, and a sub-instance is a style.
  const CHOSEN_SUB_INSTANCES_KEY = 'tracker-chosen-sub-instances';
  let chosenSubInstances = {};
  // The theme and the style for all the scoreboards when these were chosen: when they change, all the cards start with the new ones.
  const CHOSEN_THEME_KEY = 'tracker-chosen-theme';
  const themeForAll = () => [data.selectedTheme, data.selectedStyle].filter(Boolean).join('/');

  // Non-blocking toast notifications (replaces window.alert for plugin actions)
  let toasts = [];
  let nextToastId = 1;

  function showToast(message, variant = 'info', durationMs = 5000) {
    const id = nextToastId++;
    toasts = [...toasts, { id, message, variant }];
    if (durationMs > 0) {
      setTimeout(() => dismissToast(id), durationMs);
    }
  }

  function dismissToast(id) {
    toasts = toasts.filter((t) => t.id !== id);
  }
  
  // Collapse state for categories (accordion behavior - only one open at a time)
  let expandedCategory = null; // Start folded

  // Language name translations (from OWLCMS via Tracker.LocaleName)
  // These are dynamically loaded from the server and refreshed when data arrives
  $: languageNames = data.languageNames || {};
  $: availableLocales = data.availableLocales || [];

  const AUDIO_INPUT_KIND_NAMES = {
    auto: 'Auto-detect from OBS host',
    wasapi_input_capture: 'Windows (WASAPI)',
    coreaudio_input_capture: 'macOS (CoreAudio)',
    pulse_input_capture: 'Linux (PulseAudio / PipeWire-Pulse)',
    pipewire_audio_input_capture: 'Linux (PipeWire)',
    alsa_input_capture: 'Linux (ALSA)'
  };

  // Select choices supplied at runtime by a plugin action (e.g. the mic list
  // OBS reports): { [pluginType]: { [fop]: { [optionKey]: [{value,label}] } } }
  let runtimeOptionChoices = {};
  let refreshingOptionKeys = new Set();

  // What is in use for each file that can be uploaded, from the listUploads action: { [pluginType]: { [key]: {...} } }
  let uploadStates = {};
  const UPLOADS_TAB = '__uploads';

  function mergeOptionChoices(pluginType, fop, choices) {
    if (!choices || typeof choices !== 'object') return;
    const byType = runtimeOptionChoices[pluginType] || {};
    const byFop = byType[fop] || {};
    runtimeOptionChoices = {
      ...runtimeOptionChoices,
      [pluginType]: { ...byType, [fop]: { ...byFop, ...choices } }
    };
  }

  // The lists arrive after the dialog opens: the page passes them, so that the drop-downs are drawn again when they do.
  function getOptionChoices(option, offered = runtimeOptionChoices) {
    const runtime = offered[modalScoreboard?.type]?.[modalFop]?.[option.key];
    if (Array.isArray(runtime) && runtime.length) {
      const current = scoreboardOptions[modalScoreboard.type]?.[modalFop]?.[option.key];
      const hasGroupedChoices = runtime.some((choice) => choice && typeof choice === 'object' && Array.isArray(choice.options));

      if (hasGroupedChoices) {
        const normalized = runtime.map((group) => ({
          group: group.group || t('Tracker.Home.Options'),
          options: Array.isArray(group.options) ? group.options.map((choice) => ({
            value: choice.value,
            label: choice.label || choice.value
          })) : []
        }));

        if (current && !normalized.some((group) => group.options.some((choice) => choice.value === current))) {
          normalized.push({
            group: t('Tracker.Home.SelectedValue'),
            options: [{ value: current, label: t('Tracker.Home.NotDetected', current) }]
          });
        }
        return normalized;
      }

      // Keep a value configured elsewhere selectable even if this host lacks it.
      if (current && !runtime.some((choice) => choice.value === current)) {
        return [...runtime, { value: current, label: t('Tracker.Home.NotDetected', current) }];
      }
      return runtime;
    }
    return (option.options || []).map((opt) => ({ value: opt, label: getDisplayName(opt, option.key) }));
  }

  // multiselect options: the value is a comma-separated list of the checked choices
  function getMultiselectChoices(option, offered = runtimeOptionChoices) {
    const runtime = offered[modalScoreboard?.type]?.[modalFop]?.[option.key];
    if (Array.isArray(runtime) && runtime.length) return runtime;
    return (option.options || []).map((opt) => ({ value: opt, label: getDisplayName(opt, option.key) }));
  }

  function getMultiselectValues(value) {
    return String(value ?? '').split(',').filter((item) => item !== '');
  }

  function setMultiselectValues(option, values) {
    scoreboardOptions[modalScoreboard.type][modalFop][option.key] = values.join(',');
  }

  function toggleMultiselectValue(option, value, checked) {
    const current = getMultiselectValues(scoreboardOptions[modalScoreboard.type][modalFop][option.key]);
    const values = checked ? [...current.filter((item) => item !== value), value] : current.filter((item) => item !== value);
    // keep the order of the choices
    const order = getMultiselectChoices(option).map((choice) => choice.value);
    setMultiselectValues(option, values.sort((a, b) => order.indexOf(a) - order.indexOf(b)));
  }

  async function refreshOptionChoices(option) {
    if (!modalScoreboard || !option?.refreshAction) return;
    refreshingOptionKeys = new Set(refreshingOptionKeys).add(option.key);
    try {
      await callPluginAction(modalScoreboard.type, option.refreshAction, modalFop, { silent: true });
    } finally {
      const next = new Set(refreshingOptionKeys);
      next.delete(option.key);
      refreshingOptionKeys = next;
    }
  }

  function getDisplayName(option, optionKey) {
    const named = modalScoreboard?.options?.find((candidate) => candidate.key === optionKey)?.choiceLabels?.[option];
    if (named) return named;
    // If this is a language option, use the language name translations
    if (optionKey === 'language' && languageNames[option]) {
      return languageNames[option];
    }
    // Scene template: show filename or "None" for empty
    if (optionKey === 'sceneTemplate') {
      return option === '' ? 'None (manual OBS configuration)' : option;
    }
    if (optionKey === 'audioInputKind') {
      return AUDIO_INPUT_KIND_NAMES[option] || option;
    }
    return option;
  }

  function sortScoreboards(a, b) {
    return (a.order || 999) - (b.order || 999);
  }
  
  // Server-side defaults can be overridden by external JSON configuration.
  $: configuredCategoryOrder = Array.isArray(data.landingPageCategories) ? data.landingPageCategories : [];

  // Filter out hidden plugins (order === -1), then group by configured landing-page categories.
  $: visibleScoreboards = data.scoreboards.filter((scoreboard) => scoreboard.order !== -1 && !scoreboard.instanceOf);

  $: scoreboardsByCategory = visibleScoreboards.reduce((groups, scoreboard) => {
    const category = scoreboard?.category || '';
    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push(scoreboard);
    return groups;
  }, {});

  $: categorySections = configuredCategoryOrder
    .map((section) => ({
      ...section,
      scoreboards: [...(scoreboardsByCategory[section.category] || [])].sort(sortScoreboards)
    }))
    .filter((section) => section.scoreboards.length > 0);

  function getCategoryIndex(category) {
    return configuredCategoryOrder.findIndex((section) => section.category === category);
  }
  
  // Compute CSS order for each category: expanded one gets order 0, others keep default order
  $: categoryOrder = (cat) => {
    const index = getCategoryIndex(cat);
    if (!expandedCategory) return index;
    if (cat === expandedCategory) return -1;  // Expanded goes first
    return index;
  };
  
  // Toggle function for accordion behavior
  function toggleCategory(category) {
    expandedCategory = expandedCategory === category ? null : category;
  }

  // the saved defaults, and for the options saved per platform, the value saved for this platform
  function getOptionDefaults(scoreboard, fop = '') {
    const optionDefaults = {};
    scoreboard?.options?.forEach((opt) => {
      const platformValue = fop && opt.perPlatform && opt.platforms && Object.prototype.hasOwnProperty.call(opt.platforms, fop);
      optionDefaults[opt.key] = platformValue ? opt.platforms[fop] : opt.default;
    });
    return optionDefaults;
  }

  function getOptionContextKey(fop = '') {
    return fop ?? '';
  }

  // what a page or action of a platform gets: its own settings, and those shared by all platforms
  function optionsFor(type, fop = '') {
    const own = scoreboardOptions[type]?.[getOptionContextKey(fop)] || {};
    const scoreboard = data.scoreboards.find((candidate) => candidate.type === type);
    if (!fop || !usesPlatforms(scoreboard)) return own;
    const event = scoreboardOptions[type]?.[''] || {};
    const eventKeys = (scoreboard.options || []).filter((option) => !option.perPlatform).map((option) => option.key);
    return { ...own, ...Object.fromEntries(eventKeys.filter((key) => key in event).map((key) => [key, event[key]])) };
  }

  function getModalTitle(scoreboard, fop = '') {
    return `${scoreboard.name} — ${fop ? `${t('Platform')} ${fop}` : t('Tracker.Home.Settings')}`;
  }

  // what is saved, from which the values of scoreboardOptions were made
  let savedValues = {};

  /** the values for a dialog and its pages: what is saved, with what was chosen since and is not saved */
  function startValues(scoreboard, fop = '') {
    const { type } = scoreboard;
    const saved = getOptionDefaults(scoreboard, fop);
    const chosen = scoreboard.instanceOf && keepsChoices(scoreboard)
      ? unsavedChoices(scoreboard.options, scoreboardOptions[type]?.[fop], savedValues[type]?.[fop]) : {};
    savedValues[type] = { ...savedValues[type], [fop]: saved };
    return { ...saved, ...chosen };
  }

  /** an instance can be saved from elsewhere: its card then has the new values, and keeps what was chosen here */
  function followSaved(scoreboards) {
    for (const scoreboard of scoreboards || []) {
      if (!scoreboard.instanceOf || !keepsChoices(scoreboard) || !savedValues[scoreboard.type]) continue;
      if (hasUnsavedChanges(scoreboard.options || [], getOptionDefaults(scoreboard), savedValues[scoreboard.type][''])) resetToSaved(scoreboard);
    }
  }
  // Initialize default options for each scoreboard once the data is available
  let defaultsInitialized = false;
  $: if (!defaultsInitialized && data.scoreboards?.length) {
    const initialOptions = {};

    data.scoreboards.forEach((scoreboard) => {
      initialOptions[scoreboard.type] = {};

      initialOptions[scoreboard.type][''] = startValues(scoreboard);

      data.fops?.forEach((fop) => {
        initialOptions[scoreboard.type][fop] = startValues(scoreboard, fop);
      });
    });

    scoreboardOptions = initialOptions;
    defaultsInitialized = true;
  }
  $: if (defaultsInitialized) followSaved(data.scoreboards);
  
  async function openOptionsModal(scoreboard, fop) {
    modalGeneration++;
    const optionKey = fop ?? '';

    // the saved options of an instance can have been changed from elsewhere
    if (scoreboard.instanceOf) {
      const generation = modalGeneration;
      await invalidateAll();
      if (generation !== modalGeneration) return;
      scoreboard = data.scoreboards.find((candidate) => candidate.type === scoreboard.type);
      if (!scoreboard) {
        showToast(t('Tracker.Home.SettingsMissing'), 'error');
        return;
      }
      resetToSaved(scoreboard);
    }

    // Ensure scoreboardOptions is initialized for this type and FOP
    if (!scoreboardOptions[scoreboard.type]) {
      scoreboardOptions[scoreboard.type] = {};
    }
    if (!scoreboardOptions[scoreboard.type][optionKey]) {
      scoreboardOptions[scoreboard.type][optionKey] = getOptionDefaults(scoreboard, optionKey);
    }
    
    modalScoreboard = scoreboard;
    modalFop = optionKey;
    const optionTabs = getOptionTabs(scoreboard, scoreboardOptions[scoreboard.type][optionKey], optionKey);
    activeOptionTab = optionTabs[0]?.groupName || null;
    showModal = true;

    for (const option of scoreboard.options || []) {
      if (option.refreshAction) refreshOptionChoices(option);
    }
    if (uploadsInDialog(scoreboard, optionKey).length > 0) listUploads();
  }

  const listUploads = () => callPluginAction(modalScoreboard.type, 'listUploads', modalFop, { silent: true });

  /** the files that are in use can depend on the other settings, such as the theme */
  function openOptionTab(tab) {
    activeOptionTab = tab.groupName;
    if (tab.uploads) listUploads();
  }
  
  /** an instance starts again from what is saved. What was chosen is kept for the next pages, or forgotten: see keepsChoices */
  function resetToSaved(scoreboard) {
    const { [scoreboard.type]: _typed, ...others } = scoreboardOptions;
    const contexts = Object.keys(_typed || {});
    scoreboardOptions = { ...others, [scoreboard.type]: Object.fromEntries([...new Set(['', ...contexts])].map((fop) => [fop, startValues(scoreboard, fop)])) };
  }

  function closeModal() {
    modalGeneration++;
    const closed = modalScoreboard;
    showModal = false;
    modalScoreboard = null;
    modalFop = null;
    activeOptionTab = null;
    // the page has the new values once they are saved
    const saved = closed?.instanceOf && data.scoreboards.find((candidate) => candidate.type === closed.type);
    if (saved) resetToSaved(saved);
  }

  function chooseInstance(card, type) {
    chosenInstances = { ...chosenInstances, [card.type]: type };
    keepChosen();
  }

  function chooseSubInstance(card, name) {
    chosenSubInstances = { ...chosenSubInstances, [card.type]: name };
    keepChosen();
  }

  function keepChosen() {
    try {
      localStorage.setItem(CHOSEN_INSTANCES_KEY, JSON.stringify(chosenInstances));
      localStorage.setItem(CHOSEN_SUB_INSTANCES_KEY, JSON.stringify(chosenSubInstances));
      localStorage.setItem(CHOSEN_THEME_KEY, themeForAll());
    } catch {
      // the choice is then for this page only
    }
  }

  /** New: an instance with the default files and values. It is chosen on the card, and its options are opened. */
  async function newInstance(card) {
    const suggested = data.competitionName === 'OWLCMS Competition' ? '' : data.competitionName;
    const instanceName = window.prompt(t('Tracker.Home.NewPrompt', card.name), suggested);
    if (instanceName === null) return;
    const result = await callPluginAction(card.type, 'createInstance', '', { optionValues: { instanceName } });
    if (!result?.success) return;
    await invalidateAll();
    chooseInstance(card, result.instance);
    await tick();
    const created = data.scoreboards.find((scoreboard) => scoreboard.type === result.instance);
    if (created) await openOptionsModal(created, '');
  }

  /** Copy As New: what is on the screen is saved under a new name. The dialog stays on the one it was opened for. */
  async function copyInstance() {
    const { type, instanceName: current, instanceOf } = modalScoreboard;
    const names = instancesOf(data.scoreboards, { type: instanceOf }).map((instance) => instance.instanceName);
    const suggested = copyName(current, names, (original, number) => (number === 1
      ? t('Tracker.Home.CopyName', original) : t('Tracker.Home.CopyNameNumbered', original, number)));
    const instanceName = window.prompt(t('Tracker.Home.CopyPrompt', current), suggested);
    if (instanceName === null) return;
    const result = await callPluginAction(type, 'copyInstance', modalFop, {
      optionValues: { ...(scoreboardOptions[type]?.[modalFop] || {}), instanceName }, silent: true
    });
    if (!result?.success) {
      showToast(result?.message || t('Tracker.Home.ActionFailed'), 'error', 8000);
      return;
    }
    showToast(t('Tracker.Home.Copied', instanceName.trim(), current), 'success', 8000);
    await invalidateAll();
  }

  /** Delete: the settings and the files of the instance. The dialog closes, and the card shows another one. */
  async function deleteInstance() {
    const { type, instanceName } = modalScoreboard;
    if (!window.confirm(t('Tracker.Home.DeleteConfirm', instanceName))) return;
    const result = await callPluginAction(type, 'deleteInstance', '', { optionValues: {} });
    if (!result?.success) return;
    closeModal();
    // another one can have the same name later
    const { [type]: _deleted, ...others } = scoreboardOptions;
    scoreboardOptions = others;
    delete savedValues[type];
    await invalidateAll();
  }

  /** Reset: the fields of the platform show the default values. They are used once they are saved. What a plugin hides stays. */
  function resetPlatform() {
    const { type } = modalScoreboard;
    const defaults = Object.fromEntries(optionsInDialog(modalScoreboard, modalFop).filter((option) => !option.hidden)
      .map((option) => [option.key, defaultOf(option)]));
    scoreboardOptions[type][modalFop] = { ...scoreboardOptions[type][modalFop], ...defaults };
  }

  /** Copy As New, for a platform: what is on the screen is saved for one that OWLCMS does not have yet. The dialog stays on this one. */
  async function copyPlatform() {
    const { type } = modalScoreboard;
    const fop = modalFop;
    const platformName = window.prompt(t('Tracker.Home.CopyPlatformPrompt'), '');
    if (platformName === null) return;
    const result = await callPluginAction(type, 'copyPlatform', fop, {
      optionValues: { ...(scoreboardOptions[type]?.[fop] || {}), platformName }, silent: true
    });
    if (!result?.success) {
      showToast(result?.message || t('Tracker.Home.ActionFailed'), 'error', 8000);
      return;
    }
    showToast(t('Tracker.Home.Copied', `${t('Platform')} ${platformName.trim()}`, `${t('Platform')} ${fop}`), 'success', 8000);
    await invalidateAll();
  }

  /** Delete, for a platform that is no longer in OWLCMS: its settings are removed from the file, and it leaves the card. */
  async function deletePlatform() {
    const { type } = modalScoreboard;
    const fop = modalFop;
    if (!window.confirm(t('Tracker.Home.DeletePlatformConfirm', fop))) return;
    const result = await callPluginAction(type, 'deletePlatform', fop, { optionValues: {} });
    if (!result?.success) return;
    closeModal();
    const { [fop]: _deleted, ...others } = scoreboardOptions[type] || {};
    scoreboardOptions = { ...scoreboardOptions, [type]: others };
    await invalidateAll();
  }

  /** the files that can be replaced are the same for all platforms: with the shared settings when there are two dialogs */
  function uploadsInDialog(scoreboard, fop = '') {
    return fop ? [] : scoreboard?.config?.uploads || [];
  }

  function getOptionTabs(scoreboard, values, fop = '') {
    const uploads = uploadsInDialog(scoreboard, fop);
    const tabs = getSettingTabs(scoreboard, values, fop);
    if (uploads.length === 0) return tabs;
    // a checkbox marked `withUploads` is about the files: it is shown with them
    const withFiles = (option) => option.withUploads && option.type === 'boolean';
    return [
      ...tabs.map((tab) => ({ ...tab, options: tab.options.filter((option) => !withFiles(option)) }))
        .filter((tab) => tab.options.length > 0),
      { groupName: UPLOADS_TAB, groupLabel: scoreboard.config.uploadsLabel || t('Tracker.Home.Files'), options: tabs.flatMap((tab) => tab.options.filter(withFiles)), uploads }
    ];
  }

  function getSettingTabs(scoreboard, values, fop = '') {
    const options = optionsInDialog(scoreboard, fop).filter((option) => isOptionVisible(option, values));
    const groupNames = [...new Set(options.filter((option) => option.group).map((option) => option.group))];

    if (groupNames.length === 0) {
      return options.length > 0
        ? [{
            groupName: 'options',
            groupLabel: t('Tracker.Home.Options'),
            options
          }]
        : [];
    }

    const groupLabels = Object.fromEntries(
      options
        .filter((option) => option.group && option.groupLabel)
        .map((option) => [option.group, option.groupLabel])
    );
    const ungrouped = options.filter((option) => !option.group);

    // Ungrouped options get their own "General" tab, placed first
    const tabs = [];
    if (ungrouped.length > 0) {
      tabs.push({
        groupName: 'options',
        groupLabel: t('Tracker.Home.General'),
        options: ungrouped
      });
    }

    groupNames.forEach((groupName) => {
      tabs.push({
        groupName,
        groupLabel: groupLabels[groupName] || groupName,
        options: options.filter((option) => option.group === groupName)
      });
    });

    return tabs.filter((tab) => tab.options.length > 0);
  }

  function getTabPanelClass(groupName) {
    return groupName === 'options'
      ? 'options-tab-panel options-tab-panel-two-column options-tab-panel-generic'
      : 'options-tab-panel options-tab-panel-two-column';
  }

  function getModalText(scoreboard, key, fallback) {
    const customText = scoreboard?.config?.modalLabels?.[key];
    return typeof customText === 'string' && customText.trim() !== '' ? customText : fallback;
  }

  function formatTabLabel(label) {
    const text = String(label || '').trim();
    if (!text) {
      return '';
    }

    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  
  /** passwords are never in an address: the page that is opened uses the saved ones */
  function unsavedSecret(scoreboard, fop) {
    return Boolean(scoreboard?.instanceOf)
      && hasUnsavedChanges(optionsInDialog(scoreboard, fop).filter((option) => option.type === 'password'), optionsFor(scoreboard.type, fop), getOptionDefaults(scoreboard, fop));
  }

  async function openScoreboard(type, fop, withOptions = false) {
    const options = optionsFor(type, fop);
    const url = getScoreboardUrl(type, fop);
    if (type === 'replays') {
      try {
        openReplaysPage(window, url, options.replayToken);
      } catch (error) {
        showToast(t('Tracker.Home.ReplaysFailed', error.message), 'error');
        return;
      }
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    // keepOptionsOpen: the dialog stays open, to produce other documents with the same choices
    const opened = data.scoreboards.find((scoreboard) => scoreboard.type === type);
    if (withOptions && unsavedSecret(opened, fop)) {
      showToast(t('Tracker.Home.UnsavedPassword'), 'info', 8000);
    }
    if (withOptions && !opened?.config?.keepOptionsOpen) {
      closeModal();
    }
  }

  // OWLCMS was disconnected: until the page has its data again
  let disconnected = false;
  let disconnections = 0;
  $: connected = received.ready && !disconnected;

  // the translations have not come yet: they are not waited for indefinitely
  let retry;
  function retryAfter(delay) {
    clearTimeout(retry);
    retry = delay ? setTimeout(invalidateAll, delay) : undefined;
  }
  $: if (browser) retryAfter(received.retryIn);

  let protocolError = null;
  $: defaultPageTitle = data.builtIn ? `OWLCMS ${t('Plugins_Menu')}` : 'OWLCMS Tracker';
  $: pageTitle = data.ready && data.competitionName && data.competitionName !== 'OWLCMS Competition'
    ? data.competitionName
    : defaultPageTitle;

  // Quiet build-time version stamp (generated by scripts/generate-version.js).
  $: versionInfo = data.versionInfo || {};
  $: versionLabel = versionInfo.trackerVersion
    ? `v${versionInfo.trackerVersion} · ${versionInfo.trackerCommit || 'unknown'} · core ${versionInfo.trackerCoreVersion || 'unknown'}`
    : '';
  $: versionTitle = versionInfo.trackerVersion
    ? `tracker ${versionInfo.trackerVersion} (${versionInfo.trackerCommit || 'unknown'})\n`
      + `tracker-core ${versionInfo.trackerCoreVersion || 'unknown'} (${versionInfo.trackerCoreCommit || 'unknown'})\n`
      + `built ${versionInfo.builtAt || 'unknown'}`
    : '';

  onMount(() => {
    if (!browser) return;
    initColorScheme();
    try {
      const chosen = JSON.parse(localStorage.getItem(CHOSEN_INSTANCES_KEY)) || {};
      const sameTheme = (localStorage.getItem(CHOSEN_THEME_KEY) || '') === themeForAll();
      chosenInstances = sameTheme ? chosen : withoutScoreboards(data.scoreboards, chosen);
      const chosenNames = JSON.parse(localStorage.getItem(CHOSEN_SUB_INSTANCES_KEY)) || {};
      chosenSubInstances = sameTheme ? chosenNames : withoutStyles(chosenNames);
    } catch {
      // nothing chosen yet
    }
    const eventSource = new EventSource('/api/client-stream');
    const markConfirmed = async () => {
      const before = disconnections;
      await invalidateAll();
      await tick();
      if (before === disconnections) disconnected = false;
    };

    const handleMessage = (event) => {
      try {
        const msg = JSON.parse(event.data || '{}');

        // Handle protocol errors
        if (msg?.type === 'protocol_error') {
          protocolError = {
            reason: msg.reason || t('Tracker.Home.ProtocolMismatch'),
            received: msg.received || null,
            minimum: msg.minimum || null
          };
          return;
        }

        // Clear protocol error on protocol_ok
        if (msg?.type === 'protocol_ok') {
          protocolError = null;
          return;
        }

        // Normalize the message body - the hub sometimes uses `data`, sometimes `payload`.
        const body = msg?.data || msg?.payload || msg || {};

        // Accept several event types that indicate competition data is available.
        // OWLCMS/hub may send 'state_update', 'competition_initialized', 'init', or 'fop_update'.
        const okTypes = ['state_update', 'competition_initialized', 'init', 'fop_update', 'hub_ready'];

        const hasFops = Array.isArray(body?.fops) && body.fops.length > 0;
        const hasCompetition = !!body?.competition;

        if (okTypes.includes(msg?.type) && (hasFops || hasCompetition || msg?.type === 'fop_update' || msg?.type === 'hub_ready')) {
          // We are receiving valid hub data; clear any previously shown protocol error.
          protocolError = null;
          markConfirmed();
        }
        // If the hub explicitly sent a 'waiting' message, ensure we reflect that
        // with the waiting message. What is on the page stays there.
        // Also clear any stale protocol banner while disconnected.
        if (msg?.type === 'waiting' || body?.message?.toLowerCase?.().includes('waiting')) {
          protocolError = null;
          disconnections++;
          disconnected = true;
        }
      } catch (error) {
        console.warn('[Landing Page] Unable to parse SSE payload', error);
      }
    };

    eventSource.addEventListener('message', handleMessage);

    return () => {
      eventSource.removeEventListener('message', handleMessage);
      eventSource.close();
      clearTimeout(retry);
    };
  });

  /** the sub-instance that is chosen for a scoreboard, which is that of its card; '' when it has none */
  $: subInstanceOf = (scoreboard) => chosenOn(scoreboard, scoreboardOptions, chosenSubInstances, { style: data.selectedStyle });
  function chosenOn(scoreboard, _options, chosen, forAll) {
    const subInstances = subInstancesOf(scoreboard, optionsFor(scoreboard.type));
    return subInstances ? chosenSubInstance(subInstances, chosen[scoreboard.instanceOf || scoreboard.type], forAll) : '';
  }

  /** the address on a card: with what was chosen in the dialog, unless the plugin only opens what is saved */
  $: getCardUrl = (scoreboard, fop) => cardUrl(scoreboard, fop, scoreboardOptions, subInstanceOf);
  function cardUrl(scoreboard, fop, _options, _subInstanceOf) {
    if (keepsChoices(scoreboard)) return getScoreboardUrl(scoreboard.type, fop);
    return `/${scoreboard.type}${fop && scoreboard.fopRequired !== false ? `?fop=${encodeURIComponent(fop)}` : ''}`;
  }

  function getScoreboardUrl(type, fop) {
    const options = optionsFor(type, fop);
    const params = new URLSearchParams();
    
    // Find the scoreboard config to get default values
    const scoreboard = data.scoreboards.find(s => s.type === type);
    
    // Only add FOP if it's required or optional (not for fopRequired: false)
    if (fop && scoreboard?.fopRequired !== false) {
      params.append('fop', fop);
    }
    
    // Add configured options to URL (only if different from default)
    Object.entries(options).forEach(([key, value]) => {
      // Find the option config to get its default value
      const optionConfig = scoreboard?.options?.find(opt => opt.key === key);
      // Secrets never go in a URL: pages use the saved default (Replays also gets the typed value through session storage).
      if (optionConfig?.type === 'password') return;
      const defaultValue = optionConfig?.default;
      
      // Only include in URL if value is different from default; a field that was emptied is different too
      if ((value ?? '') !== (defaultValue ?? '') && isSent(optionConfig, value)) {
        params.append(urlName(key), value ?? '');
      }
    });
    
    // the sub-instance is always there, so that the address is complete
    Object.entries(scoreboard?.config?.subInstances?.inAddress[subInstanceOf(scoreboard)] || {}).forEach(([name, parameter]) => params.append(name, parameter));

    // a page without a language of its own is in that of the home page
    if (!(scoreboard?.options || []).some((option) => option.key === 'language')) params.append('lang', data.language);
    return `/${type}?${params.toString()}`;
  }

  function isOptionDisabled(option, currentOptions) {
    // 'allAthletes' can disable other fields
    if (option.disabledBy === 'allAthletes') {
       return !!currentOptions?.allAthletes;
    }
    // Generic: 'disabledBy: <otherOptionKey>' disables when that option is falsy
    if (option.disabledBy) {
      return !currentOptions?.[option.disabledBy];
    }
    return false;
  }

  // When a boolean option is disabled by a (falsy) controlling option, show the
  // value that will effectively apply instead of the stored override value.
  function effectiveBooleanValue(option, currentOptions) {
    const stored = currentOptions?.[option.key];
    if (option.disabledBy && !currentOptions?.[option.disabledBy] && option.effectiveWhenDisabled !== undefined) {
      const effective = option.effectiveWhenDisabled;
      if (typeof effective === 'boolean') return effective;
      if (effective?.competitionSetting) {
        return !!data.competitionSettings?.[effective.competitionSetting];
      }
    }
    return stored;
  }


  function handlePdfClick() {
    showToast(t('Tracker.Home.PdfDelay'), 'info', 8000);
  }

  function getModalActions(scoreboard) {
    return scoreboard?.config?.modalActions || [];
  }

  function canPersistOptions(scoreboard) {
    if (!scoreboard) return false;
    if (scoreboard.config?.persistOptions === false) return false;
    return Array.isArray(scoreboard.options) && scoreboard.options.length > 0;
  }

  async function saveOptionDefaults() {
    if (!modalScoreboard) return;
    const values = scoreboardOptions[modalScoreboard.type]?.[modalFop] || {};
    // a dialog saves what it shows: the shared settings, or the settings of its platform
    const shownKeys = optionsInDialog(modalScoreboard, modalFop).map((option) => option.key);
    const optionSnapshot = Object.fromEntries(Object.entries(values).filter(([key]) => shownKeys.includes(key)));
    const result = await callPluginAction(modalScoreboard.type, 'saveOptions', modalFop, {
      optionValues: optionSnapshot
    });
    if (result?.success) {
      await invalidateAll();
      defaultsInitialized = false;
      // the dialog compares with what is saved now
      if (modalScoreboard) modalScoreboard = data.scoreboards.find((scoreboard) => scoreboard.type === modalScoreboard.type) || modalScoreboard;
    }
  }

  // the settings of a plugin are for all its platforms: its dialog has a button to open the page of each one
  $: modalPlatformRemoved = Boolean(showModal && modalFop) && removedPlatforms(modalScoreboard, data.owlcmsFops).includes(modalFop);
  $: dialogPlatforms = showModal && modalScoreboard && !modalPlatformRemoved ? platformsToOpen(modalScoreboard, modalFop, data.fops) : [];
  $: platformSuffix = (fop) => (dialogPlatforms.length > 1 ? ` ${fop || t('Access.Grant.AllPlatforms')}` : '');

  // Save stands out when what is on the screen is not what is saved
  $: unsavedChanges = Boolean(showModal && modalScoreboard?.instanceOf) && hasUnsavedChanges(
    optionsInDialog(modalScoreboard, modalFop), scoreboardOptions[modalScoreboard.type]?.[modalFop], getOptionDefaults(modalScoreboard, modalFop)
  );

  /**
   * Call a plugin action (e.g., configureOBS)
   * @param {string} pluginType - The plugin type (e.g., 'streaming', 'ledwall')
   * @param {string} action - The action to call (e.g., 'configureOBS')
   * @param {string} fop - The FOP name
   */
  async function callPluginAction(pluginType, action, fop, { download = false, silent = false, optionValues = null, handledErrors = [] } = {}) {
    const options = optionValues || optionsFor(pluginType, fop);
    const params = new URLSearchParams();
    const bodyValues = {};
    
    params.append('plugin', pluginType);
    params.append('action', action);
    
    // Empty values override saved defaults.
    Object.entries(options).forEach(([key, value]) => {
      const optionConfig = data.scoreboards.find((scoreboard) => scoreboard.type === pluginType)?.options?.find((option) => option.key === key);
      if (isSent(optionConfig, value)) {
        bodyValues[key] = value ?? '';
      }
    });
    
    // Add platform from the FOP parameter: fop is the platform the action and its saved options are for
    if (fop) {
      params.append('fop', fop);
      params.append('platform', fop);
    }
    
    try {
      const response = await fetch(`/api/plugin-action?${params.toString()}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-tracker-language': data.language },
        body: JSON.stringify(bodyValues)
      });

      // If this is a download action and the server returned a file, trigger browser download
      const contentDisposition = response.headers.get('Content-Disposition');
      if (download && contentDisposition && contentDisposition.includes('attachment')) {
        const blob = await response.blob();
        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
        const filename = filenameMatch ? filenameMatch[1] : 'download.json';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        return { success: true, message: t('Tracker.Home.DownloadStarted') };
      }

      const result = await response.json();

      mergeOptionChoices(pluginType, getOptionContextKey(fop), result.optionChoices);
      if (result.uploads) uploadStates = { ...uploadStates, [pluginType]: result.uploads };

      if (silent) {
        if (!result.success) {
          console.warn(`[Options] ${pluginType}.${action} failed: ${result.message || result.error || 'unknown error'}`);
        }
        return result;
      }

      if (result.success) {
        showToast(result.message || t('Tracker.Home.ActionDone'), 'success');
      } else if (!handledErrors.includes(result.error)) {
        showToast(result.message || t('Tracker.Home.ActionFailed'), 'error', 8000);
      }
      return result;
    } catch (error) {
      if (!silent) showToast(t('Tracker.Home.ErrorMessage', error.message), 'error', 8000);
      return { success: false, message: error.message };
    }
  }

  // New Theme: its dialog, with the name and the theme to start from; null when it is closed
  let newTheme = null;

  function openNewTheme() {
    newTheme = { name: '', theme: data.themes[0].value };
  }

  /** the actions on the themes, which all the scoreboards share */
  async function callThemeAction(action, values = {}) {
    let result;
    try {
      const response = await fetch('/api/themes', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-tracker-language': data.language },
        body: JSON.stringify({ ...values, action })
      });
      result = await response.json();
    } catch (error) {
      result = { success: false, message: t('Tracker.Home.ErrorMessage', error.message) };
    }
    if (!result.success) showToast(result.message || t('Tracker.Home.ActionFailed'), 'error', 8000);
    else if (result.message) showToast(result.message, 'success', 8000);
    return result;
  }

  // the theme and the style for all the scoreboards, in the two lists: what was chosen there, until it is applied
  let chosenForAll = {};
  $: forAll = { theme: data.selectedTheme, style: data.selectedStyle || data.styles?.[0]?.value, ...chosenForAll };
  // Apply stands out when what is in the lists is not in use, which is also so until something is selected
  $: forAllChanged = !data.themeIsSelected || forAll.theme !== data.selectedTheme || (forAll.theme !== '' && forAll.style !== data.selectedStyle);

  /** Apply: all the cards then start with this theme and this style */
  async function applyToAll() {
    const { theme, style } = forAll;
    const result = await callThemeAction('select', theme ? { theme, style } : { theme });
    if (!result.success) return;
    await invalidateAll();
    chosenForAll = {};
    chosenInstances = withoutScoreboards(data.scoreboards, chosenInstances);
    chosenSubInstances = withoutStyles(chosenSubInstances);
    keepChosen();
  }

  /** what was chosen on the cards, without the styles */
  const withoutStyles = (chosen) => Object.fromEntries(Object.entries(chosen)
    .filter(([type]) => data.scoreboards.find((card) => card.type === type)?.config.subInstances?.key !== 'style'));

  async function createTheme() {
    const result = await callThemeAction('create', newTheme);
    if (!result.success) return;
    newTheme = null;
    // it is now in the list of each scoreboard
    await invalidateAll();
  }

  function focusOnOpen(element) {
    element.focus();
  }

  function handleWindowKeydown(event) {
    if (event.key !== 'Escape') return;
    newTheme = null;
    if (showModal) {
      closeModal();
    }
  }

  async function runModalAction(actionDef) {
    if (!modalScoreboard || !actionDef?.action) return;
    if (actionDef.question && !window.confirm(actionDef.question)) return;
    let answer = {};
    if (actionDef.prompt) {
      const { key, question, default: suggested } = actionDef.prompt;
      const text = window.prompt(question, suggested === 'competitionName' ? data.competitionName : suggested || '');
      if (text === null) return;
      answer = { [key]: text };
    }
    const scoreboard = modalScoreboard;
    const fop = modalFop;
    const context = getOptionContextKey(fop);
    const generation = modalGeneration;
    const currentOptions = scoreboardOptions[scoreboard.type]?.[context] || {};
    let optionValues = actionDef.params || actionDef.prompt ? { ...currentOptions, ...actionDef.params, ...answer } : null;
    let result;
    try {
      if (actionDef.upload === true) {
        result = await runUploadAction({
          action: actionDef, options: currentOptions,
          confirm: (name, question) => generation === modalGeneration && confirmReplace(name, question || t('Tracker.Home.Overwrite', name)),
          call: (values, handledErrors) => generation === modalGeneration
            ? callPluginAction(scoreboard.type, actionDef.action, fop, { optionValues: values, handledErrors })
            : null
        });
      } else {
        result = await callPluginAction(scoreboard.type, actionDef.action, fop, {
          download: actionDef.download === true, optionValues
        });
      }
    } catch (error) {
      showToast(t('Tracker.Home.UploadFailed', error.message), 'error', 8000);
      return;
    }
    if (result?.success && generation === modalGeneration) {
      const updates = returnedOptionValues(scoreboard.options, result.optionValues);
      scoreboardOptions[scoreboard.type][context] = { ...scoreboardOptions[scoreboard.type][context], ...updates };
    }
    if (result?.success && (actionDef.refreshDataOnSuccess || result.refreshData)) {
      await invalidateAll();
      defaultsInitialized = false;
      // the lists of the dialog can have something new
      if (modalScoreboard) modalScoreboard = data.scoreboards.find(({ type }) => type === modalScoreboard.type) || modalScoreboard;
    }
    if (result?.success && actionDef.closeModalOnSuccess) {
      closeModal();
    }
  }
</script>

{#snippet cogIcon()}
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
{/snippet}

<!-- Under the introduction of a card: the settings of the plugin. With instances: the one in use, the cog for its settings, and + for a new one unless the section shares them -->
{#snippet cardSettings(card, scoreboard)}
  {#if card.hasInstances}
    <div class="lumo-field">
      <div class="card-lists">
        {#if scoreboard}
          <select
            aria-label={t('Tracker.Home.Settings')}
            value={scoreboard.type}
            on:change={(event) => chooseInstance(card, event.currentTarget.value)}
          >
            {#each instancesOf(data.scoreboards, card) as instance (instance.type)}
              <option value={instance.type}>{instance.instanceName}</option>
            {/each}
          </select>
          {@render settingsButton(scoreboard, '', t('Tracker.Home.Settings'))}
        {:else}
          <div class="instance-none">{t('Tracker.Home.NoSettings')}</div>
        {/if}
        {#if canAddInstance(card, scoreboard)}
          <button
            type="button"
            class="lumo-btn lumo-btn-secondary lumo-btn-icon"
            title={t('Tracker.Home.NewHelp')}
            aria-label={t('Tracker.Home.New')}
            on:click={() => newInstance(card)}
          >+</button>
        {/if}
        {@render subInstanceList(card, scoreboard)}
      </div>
    </div>
  {:else if optionsInDialog(scoreboard).length > 0 || uploadsInDialog(scoreboard).length > 0}
    <div class="fop-row">
      <button
        type="button"
        class="lumo-btn lumo-btn-secondary plugin-settings-btn"
        title={usesPlatforms(scoreboard) ? t('Tracker.Home.EventSettingsHelp') : undefined}
        on:click={() => openOptionsModal(scoreboard, '')}
      >
        {@render cogIcon()}
        {t('Tracker.Home.Settings')}
      </button>
    </div>
  {/if}
  {#if !card.hasInstances && subInstanceOf(scoreboard)}
    <div class="lumo-field">{@render subInstanceList(card, scoreboard)}</div>
  {/if}
{/snippet}

<!-- Under the instance: its sub-instances. For a scoreboard, the style under the theme -->
{#snippet subInstanceList(card, scoreboard)}
  {#if scoreboard && subInstanceOf(scoreboard)}
    {@const { label, options, choiceLabels } = scoreboard.config.subInstances}
    <select
      aria-label={label}
      title={label}
      value={subInstanceOf(scoreboard)}
      on:change={(event) => chooseSubInstance(card, event.currentTarget.value)}
    >
      {#each options as name (name)}
        <option value={name}>{choiceLabels?.[name] ?? name}</option>
      {/each}
    </select>
  {/if}
{/snippet}

{#snippet settingsButton(scoreboard, fop, label)}
  <button
    type="button"
    class="lumo-btn lumo-btn-secondary lumo-btn-icon"
    title={label}
    aria-label={label}
    on:click={() => openOptionsModal(scoreboard, fop)}
  >
    {@render cogIcon()}
  </button>
{/snippet}

<!-- Next to the button of a platform: the settings that are its own -->
{#snippet platformSettingsButton(scoreboard, fop)}
  {#if hasPlatformSettings(scoreboard)}
    {@render settingsButton(scoreboard, fop, `${t('Platform')} ${fop} — ${t('Tracker.Home.Settings')}`)}
  {/if}
{/snippet}

<!-- After the platforms: those that only the settings have. They have no page, and can be changed, copied or deleted. -->
{#snippet removedPlatformRows(scoreboard)}
  {#each removedPlatforms(scoreboard, data.owlcmsFops) as fop (fop)}
    <div class="fop-row">
      <span class="lumo-btn fop-link fop-removed" title={t('Tracker.Home.PlatformRemoved', fop)}>
        {t('Platform')} {fop}
      </span>
      {@render platformSettingsButton(scoreboard, fop)}
    </div>
  {/each}
{/snippet}

<svelte:head>
  <title>{pageTitle}</title>
</svelte:head>

<svelte:window on:keydown={handleWindowKeydown} />

<div class="lumo-app" data-color-scheme={$colorScheme}>
  <header class="lumo-navbar">
    <div class="lumo-navbar-inner">
      <div class="lumo-navbar-brand">
        <img src="/left.png" alt="OWLCMS" class="navbar-logo" />
        <h1 class="lumo-navbar-title">{pageTitle}</h1>
      </div>

      <div class="lumo-navbar-actions">
        {#if protocolError}
          <span class="lumo-badge lumo-badge-error">{t('Tracker.Home.ProtocolMismatch')}</span>
        {:else if connected}
          <span class="lumo-badge lumo-badge-success">{t('Tracker.Home.Connected', data.fops.length)}</span>
        {/if}

        {#if versionLabel}
          <span class="lumo-text-secondary version-stamp" title={versionTitle}>{versionLabel}</span>
        {/if}

        {#if data.pageLanguages.length > 0}
          <div class="lumo-field language-choice">
            <select
              aria-label={t('Tracker.Home.Language')}
              title={t('Tracker.Home.Language')}
              value={data.language}
              disabled={!connected}
              on:change={(event) => chooseLanguage(event.currentTarget.value)}
            >
              {#each data.pageLanguages as language (language)}
                <option value={language}>{languageNames[language] || language}</option>
              {/each}
            </select>
          </div>
        {/if}

        <button
          type="button"
          class="lumo-btn lumo-btn-tertiary lumo-btn-icon"
          on:click={toggleColorScheme}
          title={$colorScheme === 'dark' ? t('ColorScheme.Light') : t('ColorScheme.Dark')}
          aria-label={$colorScheme === 'dark' ? t('ColorScheme.Light') : t('ColorScheme.Dark')}
        >
          {#if $colorScheme === 'dark'}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          {:else}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          {/if}
        </button>
      </div>
    </div>
  </header>

  <main class="lumo-main">
    {#if protocolError}
      <div class="lumo-banner lumo-banner-error" role="alert">
        <div class="banner-body">
          <div class="lumo-banner-title">{t('Tracker.Home.ProtocolMismatch')}</div>
          <p class="banner-text">{protocolError.reason}</p>
          {#if protocolError.received || protocolError.minimum}
            <p class="banner-meta">
              {#if protocolError.received}{t('Tracker.Home.ProtocolReceived', protocolError.received)}{/if}
              {#if protocolError.received && protocolError.minimum} · {/if}
              {#if protocolError.minimum}{t('Tracker.Home.ProtocolRequired', protocolError.minimum)}{/if}
            </p>
          {/if}
        </div>
      </div>
    {:else if !connected}
      <div class="lumo-banner lumo-banner-warning" role="status">
        <div class="lumo-banner-title">{t('Tracker.WaitingForData')}</div>
      </div>
    {/if}

    {#if data.dropinProblems?.length > 0}
      <div class="lumo-banner lumo-banner-error" role="alert">
        <div class="banner-body">
          <div class="lumo-banner-title">{t('Tracker.Home.PluginErrors')}</div>
          {#each data.dropinProblems as problem}
            <p class="banner-text">
              <strong>{problem.plugin}</strong>: {problem.message}{#if problem.previousInUse}. {t('Tracker.Home.PreviousVersion')}{/if}
            </p>
          {/each}
        </div>
      </div>
    {/if}

    {#if data.ready}
    <div class="categories-stack">
      {#each categorySections as section}
        <section
          class="lumo-section"
          class:documents-section={section.category === 'documents'}
          style:order={categoryOrder(section.category)}
        >
          <button
            type="button"
            class="lumo-details-summary"
            aria-expanded={expandedCategory === section.category}
            on:click={() => toggleCategory(section.category)}
          >
            <svg
              class="lumo-details-chevron"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M6 4l4 4-4 4" />
            </svg>
            <span class="category-heading">{section.title}</span>
            <span class="lumo-badge category-count">{section.scoreboards.length}</span>
          </button>

          {#if expandedCategory === section.category}
            <!-- the themes are for all the scoreboards of this section -->
            {#if section.category === 'standard'}
              <div class="section-actions">
                <div class="lumo-field for-all">
                  <label for="theme-for-all">{t('Tracker.Home.ThemeForAll')}</label>
                  <select id="theme-for-all" aria-describedby="for-all-help" value={forAll.theme} on:change={(event) => { chosenForAll = { ...chosenForAll, theme: event.currentTarget.value }; }}>
                    <option value="">{t('Tracker.Home.None')}</option>
                    {#each data.themes as theme (theme.value)}
                      <option value={theme.value}>{theme.label}</option>
                    {/each}
                  </select>
                </div>
                {#if forAll.theme}
                  <div class="lumo-field for-all">
                    <label for="style-for-all">{t('Tracker.Option.style')}</label>
                    <select id="style-for-all" value={forAll.style} on:change={(event) => { chosenForAll = { ...chosenForAll, style: event.currentTarget.value }; }}>
                      {#each data.styles as style (style.value)}
                        <option value={style.value}>{style.label}</option>
                      {/each}
                    </select>
                  </div>
                {/if}
                <button type="button" class="lumo-btn {forAllChanged ? 'lumo-btn-primary' : 'lumo-btn-secondary'}" on:click={applyToAll}>{t('Apply')}</button>
                <div class="theme-buttons">
                  <button type="button" class="lumo-btn lumo-btn-secondary" on:click={openNewTheme}>{t('Tracker.Option.action.createTheme')}</button>
                  {#if data.canOpenFolders}
                    <button type="button" class="lumo-btn lumo-btn-secondary" on:click={() => callThemeAction('openFolder')}>{t('Tracker.Home.OpenThemes')}</button>
                  {/if}
                </div>
                <p id="for-all-help" class="lumo-helper">{t('Tracker.Home.ThemeForAll.help')}</p>
              </div>
              {#if data.themesToUpdate?.length > 0}
                <div class="lumo-banner lumo-banner-warning" role="status">
                  <p class="banner-text">{t('Tracker.Home.ThemesToUpdate', data.themesToUpdate.join(', '))}</p>
                </div>
              {/if}
            {/if}
            <div class="scoreboards-grid">
              {#each section.scoreboards as card (card.type)}
                {@const scoreboard = card.hasInstances ? chosenInstance(data.scoreboards, card, chosenInstances) : card}
                {#if section.category === 'documents'}
                  <article class="lumo-card scoreboard-card document-card">
                    <h3 class="card-title">{card.name}</h3>
                    <p class="card-description">{@html card.description}</p>
                    {@render cardSettings(card, scoreboard)}
                    {#if scoreboard}
                    <div class="fop-links">
                        {#if scoreboard.fopRequired === false}
                          <div class="fop-list">
                            <div class="fop-row">
                              <a
                                href={getCardUrl(scoreboard, null)}
                                class="lumo-btn lumo-btn-primary fop-link"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {card.hasInstances ? t('Tracker.Home.Open') : t('Tracker.Home.Generate')}
                              </a>
                              {#if scoreboard.additionalDependencies?.includes('puppeteer-core')}
                                <div class="pdf-btn-container">
                                  <a
                                    href="/api/generate-pdf?type={scoreboard.type}"
                                    data-sveltekit-reload
                                    class="lumo-btn lumo-btn-error pdf-btn"
                                    title={t('Tracker.Home.PdfDelay')}
                                    on:click={handlePdfClick}
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                      <polyline points="14 2 14 8 20 8" />
                                    </svg>
                                    PDF
                                  </a>
                                </div>
                              {/if}
                            </div>
                          </div>
                        {:else if scoreboard.fopRequired === 'optional'}
                          <div class="fop-subheading">{t('SelectPlatform')}</div>
                          <div class="fop-list">
                            {#each data.fops as fop}
                              <div class="fop-row">
                                <a
                                  href={getCardUrl(scoreboard, fop)}
                                  class="lumo-btn lumo-btn-primary fop-link"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {t('Platform')} {fop}
                                </a>
                                {@render platformSettingsButton(scoreboard, fop)}
                              </div>
                            {/each}
                            {@render removedPlatformRows(scoreboard)}
                            <div class="fop-row">
                              <a
                                href={getCardUrl(scoreboard, null)}
                                class="lumo-btn lumo-btn-secondary fop-link"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {t('Access.Grant.AllPlatforms')}
                              </a>
                            </div>
                          </div>
                        {:else}
                          <div class="fop-subheading">{t('SelectPlatform')}</div>
                          <div class="fop-list">
                            {#each data.fops as fop}
                              <div class="fop-row">
                                <a
                                  href={getCardUrl(scoreboard, fop)}
                                  class="lumo-btn lumo-btn-primary fop-link"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {t('Platform')} {fop}
                                </a>
                                {@render platformSettingsButton(scoreboard, fop)}
                              </div>
                            {/each}
                            {@render removedPlatformRows(scoreboard)}
                          </div>
                        {/if}
                    </div>
                    {/if}
                  </article>
                {:else}
                  <article class="lumo-card scoreboard-card">
                    <h3 class="card-title">{card.name}</h3>
                    <p class="card-description">{@html card.description}</p>
                    {@render cardSettings(card, scoreboard)}

                    {#if scoreboard}
                    <div class="fop-links">
                      {#if !usesPlatforms(scoreboard)}
                        <div class="fop-list">
                          <div class="fop-row">
                            <a
                              href={getCardUrl(scoreboard, '')}
                              class="lumo-btn lumo-btn-primary fop-link"
                              target="_blank"
                              rel="noopener noreferrer"
                              on:click={(event) => {
                                if (scoreboard.type === 'replays') {
                                  event.preventDefault();
                                  openScoreboard(scoreboard.type, '');
                                }
                              }}
                            >
                              {t('Tracker.Home.Open')}
                            </a>
                          </div>
                        </div>
                      {:else}
                        <div class="fop-subheading">{t('SelectPlatform')}</div>
                        <div class="fop-list">
                          {#each data.fops as fop}
                            <div class="fop-row">
                              <a
                                href={getCardUrl(scoreboard, fop)}
                                class="lumo-btn lumo-btn-primary fop-link"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {t('Platform')} {fop}
                              </a>
                              {@render platformSettingsButton(scoreboard, fop)}
                            </div>
                          {/each}
                          {@render removedPlatformRows(scoreboard)}
                        </div>
                      {/if}
                    </div>
                    {/if}
                  </article>
                {/if}
              {/each}
            </div>
          {/if}
        </section>
      {/each}
    </div>
    {/if}
  </main>

  {#if newTheme}
    <div class="lumo-dialog-backdrop">
      <div class="lumo-dialog lumo-dialog-sm" role="dialog" aria-modal="true" aria-labelledby="new-theme-title">
        <div class="lumo-dialog-header">
          <h3 id="new-theme-title" class="lumo-dialog-title">{t('Tracker.Option.action.createTheme')}</h3>
        </div>
        <form id="new-theme-form" class="lumo-dialog-body new-theme" on:submit|preventDefault={createTheme}>
          <div class="lumo-field">
            <label for="new-theme-name">{t('Tracker.Option.action.createTheme.prompt')}</label>
            <input id="new-theme-name" type="text" required maxlength="80" bind:value={newTheme.name} use:focusOnOpen />
          </div>
          <div class="lumo-field">
            <label for="new-theme-start">{t('Tracker.Home.ThemeStart')}</label>
            <select id="new-theme-start" bind:value={newTheme.theme}>
              {#each data.themes as theme (theme.value)}
                <option value={theme.value}>{theme.label}</option>
              {/each}
            </select>
            <p class="lumo-field-helper">{t('Tracker.Option.action.createTheme.help')}</p>
          </div>
        </form>
        <div class="lumo-dialog-footer">
          <button type="button" class="lumo-btn lumo-btn-tertiary" on:click={() => { newTheme = null; }}>{t('Cancel')}</button>
          <button type="submit" form="new-theme-form" class="lumo-btn lumo-btn-primary">{t('Add')}</button>
        </div>
      </div>
    </div>
  {/if}

  <!-- Options Modal -->
  {#if showModal && modalScoreboard}
    <!-- svelte-ignore a11y-click-events-have-key-events -->
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div class="lumo-dialog-backdrop" on:click={closeModal}>
      <div
        class="lumo-dialog options-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="options-dialog-title"
        tabindex="-1"
        on:click|stopPropagation
      >
        <div class="lumo-dialog-header">
          <h3 id="options-dialog-title" class="lumo-dialog-title">
            {getModalTitle(modalScoreboard, modalFop)}
          </h3>
          <button
            type="button"
            class="lumo-btn lumo-btn-tertiary lumo-btn-icon"
            on:click={closeModal}
            aria-label={t('Close')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div class="lumo-dialog-body">
          {#if modalPlatformRemoved}
            <div class="lumo-banner lumo-banner-warning removed-banner" role="status">
              <div class="lumo-banner-title">{t('Tracker.Home.PlatformRemoved', modalFop)}</div>
            </div>
          {/if}
          {#if emptyDialogReason(modalScoreboard, modalFop)}
            <p class="dialog-empty">
              {emptyDialogReason(modalScoreboard, modalFop) === 'managedByPlugin' ? t('Tracker.Home.ManagedByPlugin') : t('Tracker.Home.PluginNoSettings')}
            </p>
          {:else if modalScoreboard.options && modalScoreboard.options.length > 0}
            {@const optionTabs = getOptionTabs(modalScoreboard, scoreboardOptions[modalScoreboard.type][modalFop], modalFop)}
            {@const activeTab = optionTabs.find((tab) => tab.groupName === activeOptionTab) || optionTabs[0]}
            {#if optionTabs.length > 1}
              <div class="lumo-tabs" role="tablist" aria-label={t('Tracker.Home.Options')}>
                {#each optionTabs as tab}
                  <button
                    type="button"
                    class="lumo-tab"
                    class:active={activeTab?.groupName === tab.groupName}
                    role="tab"
                    aria-selected={activeTab?.groupName === tab.groupName}
                    on:click={() => openOptionTab(tab)}
                  >
                    {formatTabLabel(tab.groupLabel)}
                  </button>
                {/each}
              </div>
            {/if}
            {#if activeTab?.uploads}
              <div role="tabpanel">
                {#each activeTab.options as option (option.key)}
                  <div class="lumo-checkbox uploads-option">
                    <input
                      type="checkbox"
                      id="{modalScoreboard.type}-{modalFop}-{option.key}"
                      bind:checked={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                    />
                    <label for="{modalScoreboard.type}-{modalFop}-{option.key}">{option.label}</label>
                  </div>
                {/each}
                <UploadList
                  items={activeTab.uploads}
                  states={uploadStates[modalScoreboard.type]}
                  actions={modalScoreboard.config.uploadActions}
                  run={runModalAction}
                  {t}
                />
              </div>
            {:else if activeTab}
              <div class={getTabPanelClass(activeTab.groupName)} role="tabpanel">
                {#each activeTab.options as option}
                  {#if !option.hidden && !option.attachTo}
                    <div class="lumo-field" class:disabled-option={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}>
                      <label for="{modalScoreboard.type}-{modalFop}-{option.key}">
                        {option.label}
                      </label>

                      {#if option.type === 'select'}
                        <div class="select-row" class:with-refresh={option.refreshAction && option.refreshButton !== false}>
                          <select
                            id="{modalScoreboard.type}-{modalFop}-{option.key}"
                            bind:value={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                            disabled={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}
                          >
                            {#each getOptionChoices(option, runtimeOptionChoices) as choice}
                              {#if choice && typeof choice === 'object' && Array.isArray(choice.options)}
                                <optgroup label={choice.group}>
                                  {#each choice.options as nested}
                                    <option value={nested.value}>{nested.label}</option>
                                  {/each}
                                </optgroup>
                              {:else}
                                <option value={choice.value}>{choice.label}</option>
                              {/if}
                            {/each}
                          </select>
                          <!-- refreshButton: false keeps the refresh when the dialog opens, without the button -->
                          {#if option.refreshAction && option.refreshButton !== false}
                            <button
                              type="button"
                              class="lumo-btn lumo-btn-secondary lumo-btn-icon"
                              title={t('Tracker.Home.RefreshList')}
                              aria-label={t('Tracker.Home.RefreshList')}
                              disabled={refreshingOptionKeys.has(option.key)}
                              on:click={() => refreshOptionChoices(option)}
                            >
                              {refreshingOptionKeys.has(option.key) ? '…' : '⟳'}
                            </button>
                          {/if}
                          <!-- buttons acting on this option's value (same definitions as modalActions) -->
                          {#each option.actions || [] as actionDef}
                            <button
                              type="button"
                              class="lumo-btn lumo-btn-secondary"
                              title={actionDef.title || actionDef.label}
                              on:click={() => runModalAction(actionDef)}
                            >
                              {actionDef.label}
                            </button>
                          {/each}
                        </div>
                      {:else if option.type === 'ordered-list'}
                        <OrderedList
                          label={option.label}
                          {t}
                          id="{modalScoreboard.type}-{modalFop}-{option.key}"
                          value={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                          choices={getMultiselectChoices(option, runtimeOptionChoices)}
                          disabled={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}
                          onchange={(value) => scoreboardOptions[modalScoreboard.type][modalFop][option.key] = value}
                        />
                        <div class="select-row">
                          {#if option.refreshAction && option.refreshButton !== false}
                            <button
                              type="button"
                              class="lumo-btn lumo-btn-secondary lumo-btn-icon"
                              title={t('Tracker.Home.RefreshList')}
                              aria-label="{t('Tracker.Home.RefreshList')} ({option.label})"
                              disabled={refreshingOptionKeys.has(option.key)}
                              on:click={() => refreshOptionChoices(option)}
                            >{refreshingOptionKeys.has(option.key) ? '…' : '⟳'}</button>
                          {/if}
                          {#each option.actions || [] as actionDef}
                            <button
                              type="button"
                              class="lumo-btn lumo-btn-secondary"
                              title={actionDef.title || actionDef.label}
                              disabled={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}
                              on:click={() => runModalAction(actionDef)}
                            >{actionDef.label}</button>
                          {/each}
                        </div>
                      {:else if option.type === 'multiselect'}
                        {@const checkedValues = getMultiselectValues(scoreboardOptions[modalScoreboard.type][modalFop][option.key])}
                        <div class="checkbox-list" id="{modalScoreboard.type}-{modalFop}-{option.key}">
                          {#each getMultiselectChoices(option, runtimeOptionChoices) as choice (choice.value)}
                            <label class="checkbox-list-item">
                              <input
                                type="checkbox"
                                checked={checkedValues.includes(choice.value)}
                                disabled={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}
                                on:change={(event) => toggleMultiselectValue(option, choice.value, event.currentTarget.checked)}
                              />
                              <span>{choice.label}</span>
                            </label>
                          {:else}
                            <span class="checkbox-list-empty">—</span>
                          {/each}
                        </div>
                        <div class="checkbox-list-actions">
                          <button
                            type="button"
                            class="lumo-btn lumo-btn-tertiary"
                            on:click={() => setMultiselectValues(option, getMultiselectChoices(option).map((choice) => choice.value))}
                          >{t('Tracker.Home.All')}</button>
                          <button type="button" class="lumo-btn lumo-btn-tertiary" on:click={() => setMultiselectValues(option, [])}>{t('Tracker.Home.None')}</button>
                        </div>
                      {:else if option.type === 'hidden'}
                        <input
                          type="hidden"
                          id="{modalScoreboard.type}-{modalFop}-{option.key}"
                          bind:value={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                        />
                      {:else if option.type === 'boolean'}
                        {@const opts = scoreboardOptions[modalScoreboard.type][modalFop]}
                        {@const isDisabled = isOptionDisabled(option, opts)}
                        {@const boolValue = effectiveBooleanValue(option, opts)}
                        <div class="lumo-checkbox">
                          {#if isDisabled}
                            <input
                              type="checkbox"
                              id="{modalScoreboard.type}-{modalFop}-{option.key}"
                              checked={boolValue}
                              disabled
                            />
                          {:else}
                            <input
                              type="checkbox"
                              id="{modalScoreboard.type}-{modalFop}-{option.key}"
                              bind:checked={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                            />
                          {/if}
                          <label for="{modalScoreboard.type}-{modalFop}-{option.key}">
                            {boolValue
                              ? getModalText(modalScoreboard, 'booleanTrue', t('Tracker.Home.Yes'))
                              : getModalText(modalScoreboard, 'booleanFalse', t('Tracker.Home.No'))}
                          </label>
                        </div>
                      {:else if option.type === 'color'}
                        <div style="display: flex; align-items: center; gap: 0.75rem">
                          <input
                            type="color"
                            id="{modalScoreboard.type}-{modalFop}-{option.key}"
                            bind:value={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                            disabled={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}
                          />
                          <!-- percent sliders attached to this color (opacity) -->
                          {#each activeTab.options.filter((o) => o.attachTo === option.key) as attached (attached.key)}
                            <input
                              type="range"
                              aria-label={attached.label}
                              title={attached.label}
                              bind:value={scoreboardOptions[modalScoreboard.type][modalFop][attached.key]}
                              min={attached.min}
                              max={attached.max}
                            />
                            <span>{scoreboardOptions[modalScoreboard.type][modalFop][attached.key]}%</span>
                          {/each}
                        </div>
                      {:else if option.type === 'number'}
                        <input
                          type="number"
                          id="{modalScoreboard.type}-{modalFop}-{option.key}"
                          bind:value={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                          min={option.min}
                          max={option.max}
                          step={option.step}
                          disabled={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}
                        />
                      {:else}
                        <input
                          type={option.type === 'password' ? 'password' : 'text'}
                          id="{modalScoreboard.type}-{modalFop}-{option.key}"
                          bind:value={scoreboardOptions[modalScoreboard.type][modalFop][option.key]}
                          disabled={isOptionDisabled(option, scoreboardOptions[modalScoreboard.type][modalFop])}
                        />
                      {/if}

                      {#if option.description}
                        <p class="lumo-field-helper">{option.description}</p>
                      {/if}
                    </div>
                  {/if}
                {/each}
              </div>
            {/if}
          {/if}
        </div>

        <div class="lumo-dialog-footer">
          <div class="lumo-dialog-footer-start">
            {#if canPersistOptions(modalScoreboard)}
              <button
                type="button"
                class="lumo-btn {unsavedChanges ? 'lumo-btn-primary' : 'lumo-btn-secondary'}"
                on:click={saveOptionDefaults}
                title={modalScoreboard.instanceOf && !modalFop ? t('Tracker.Home.SaveHelp', modalScoreboard.instanceName) : modalFop
                  ? t('Tracker.Home.SaveHelp', `${t('Platform')} ${modalFop}`)
                  : getModalText(modalScoreboard, 'saveDefaultsTitle', t('Tracker.Home.SaveDefaultsHelp'))}
              >
                {getModalText(modalScoreboard, 'saveDefaults', modalScoreboard.instanceOf ? t('Save') : t('Tracker.Home.SaveDefaults'))}
              </button>
            {/if}
            {#if modalFop && canPersistOptions(modalScoreboard) && !emptyDialogReason(modalScoreboard, modalFop)}
              <button
                type="button"
                class="lumo-btn lumo-btn-secondary"
                on:click={resetPlatform}
                title={t('Tracker.Home.ResetHelp', getModalText(modalScoreboard, 'saveDefaults', modalScoreboard.instanceOf ? t('Save') : t('Tracker.Home.SaveDefaults')))}
              >
                {t('Tracker.Home.Reset')}
              </button>
              <button
                type="button"
                class="lumo-btn lumo-btn-secondary"
                on:click={copyPlatform}
                title={t('Tracker.Home.CopyPlatformHelp', modalFop)}
              >
                {t('Tracker.Home.CopyAsNew')}
              </button>
            {/if}
            {#if modalPlatformRemoved}
              <button
                type="button"
                class="lumo-btn lumo-btn-error"
                on:click={deletePlatform}
                title={t('Tracker.Home.DeletePlatformHelp', modalFop)}
              >
                {t('Delete')}
              </button>
            {/if}
            <!-- the whole instance is copied: with the shared settings when there is a dialog for each platform -->
            {#if modalScoreboard.instanceOf && !modalFop}
              <button
                type="button"
                class="lumo-btn lumo-btn-secondary"
                on:click={copyInstance}
                title={t('Tracker.Home.CopyHelp', modalScoreboard.instanceName)}
              >
                {t('Tracker.Home.CopyAsNew')}
              </button>
              <button
                type="button"
                class="lumo-btn lumo-btn-secondary"
                on:click={() => callPluginAction(modalScoreboard.type, 'downloadInstance', '', { download: true })}
                title={t('Tracker.Home.DownloadHelp', modalScoreboard.instanceName)}
              >
                {t('Download')}
              </button>
              {#if !modalScoreboard.standardInstance}
                <button
                  type="button"
                  class="lumo-btn lumo-btn-error"
                  on:click={deleteInstance}
                  title={t('Tracker.Home.DeleteHelp', modalScoreboard.instanceName)}
                >
                  {t('Delete')}
                </button>
              {/if}
            {/if}
            {#each (modalPlatformRemoved || (hasPlatformSettings(modalScoreboard) && !modalFop) ? [] : getModalActions(modalScoreboard)) as actionDef}
              <button
                type="button"
                class="lumo-btn lumo-btn-secondary"
                on:click={() => runModalAction(actionDef)}
                title={actionDef.title || actionDef.label}
              >
                {getModalText(modalScoreboard, actionDef.action, actionDef.label)}
              </button>
            {/each}
          </div>

          <div class="lumo-dialog-footer-end">
            <button type="button" class="lumo-btn lumo-btn-tertiary" on:click={closeModal}>
              {getModalText(modalScoreboard, 'cancel', modalScoreboard.instanceOf ? t('Close') : t('Cancel'))}
            </button>
            {#each dialogPlatforms as fop (fop)}
              <button type="button" class="lumo-btn lumo-btn-primary" on:click={() => openScoreboard(modalScoreboard.type, fop, true)}>
                {getModalText(modalScoreboard, 'openScoreboard', t('Tracker.Home.Open'))}{platformSuffix(fop)}
              </button>
            {/each}
          </div>
        </div>
      </div>
    </div>
  {/if}

  {#if toasts.length > 0}
    <div class="lumo-toast-container" aria-live="polite">
      {#each toasts as toast (toast.id)}
        <div class="lumo-toast lumo-toast-{toast.variant}" role="status">
          <span>{toast.message}</span>
          <button
            type="button"
            class="lumo-toast-close"
            aria-label={t('Tracker.Home.Dismiss')}
            on:click={() => dismissToast(toast.id)}
          >
            ×
          </button>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  /* the two lists are in the first column, so they have the same width. The buttons are next to the first list */
  .card-lists {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: var(--lumo-space-xs);
  }

  .card-lists > select {
    grid-column: 1;
    width: 100%;
    min-width: 0;
  }

  .instance-none {
    align-self: center;
    color: var(--lumo-secondary-text-color);
  }

  .dialog-empty {
    margin: 0;
    color: var(--lumo-secondary-text-color);
  }

  .navbar-logo {
    height: 1.75rem;
    width: auto;
    display: block;
  }

  .language-choice select {
    width: auto;
    max-width: 12rem;
  }

  .version-stamp {
    font-size: var(--lumo-font-size-xs);
    user-select: none;
    cursor: default;
  }

  .banner-body {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .banner-text,
  .banner-meta {
    margin: 0;
    font-size: var(--lumo-font-size-s);
    color: inherit;
  }

  .categories-stack {
    display: flex;
    flex-direction: column;
    gap: var(--lumo-space-m);
  }

  /* aligned at the bottom: a label can take two lines */
  .section-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--lumo-space-s);
    padding: var(--lumo-space-s) var(--lumo-space-l);
  }

  /* the two lists have the same width */
  .for-all {
    width: min(12rem, 100%);
  }

  /* the explanation is under the lists and the buttons */
  .section-actions > .lumo-helper {
    flex-basis: 100%;
    margin: 0;
  }

  /* these two are not about the lists */
  .theme-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--lumo-space-s);
    margin-left: var(--lumo-space-xl);
  }

  .new-theme {
    display: flex;
    flex-direction: column;
    gap: var(--lumo-space-m);
  }

  .category-heading {
    flex: 1;
    min-width: 0;
  }

  .category-count {
    font-variant-numeric: tabular-nums;
  }

  .scoreboards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: var(--lumo-space-m);
    padding: var(--lumo-space-s) var(--lumo-space-l) var(--lumo-space-l);
  }

  .documents-section .scoreboards-grid {
    grid-template-columns: repeat(auto-fit, minmax(280px, max-content));
  }

  .scoreboard-card {
    display: flex;
    flex-direction: column;
    gap: var(--lumo-space-s);
  }

  .card-title {
    margin: 0;
    font-size: var(--lumo-font-size-l);
    font-weight: 600;
    line-height: var(--lumo-line-height-xs);
    color: var(--lumo-header-text-color);
  }

  .card-description {
    margin: 0;
    font-size: var(--lumo-font-size-s);
    color: var(--lumo-secondary-text-color);
    line-height: var(--lumo-line-height-s);
  }

  .document-card .card-description {
    max-width: 300px;
  }

  /* at the bottom of the card; the settings stay under the description */
  .fop-links {
    margin-top: auto;
  }

  .fop-subheading {
    font-size: var(--lumo-font-size-xs);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--lumo-secondary-text-color);
    margin-bottom: var(--lumo-space-xs);
  }

  .fop-list {
    display: flex;
    flex-direction: column;
    gap: var(--lumo-space-xs);
  }

  .fop-row {
    display: flex;
    align-items: center;
    gap: var(--lumo-space-xs);
    flex-wrap: wrap;
  }

  .fop-link {
    flex: 1;
    min-width: 0;
  }

  .removed-banner {
    margin-bottom: var(--lumo-space-m);
  }

  /* grey, and not a button: there is no page to open */
  .fop-row .fop-removed {
    border: 1px dashed currentColor;
    background: none;
    color: var(--lumo-secondary-text-color);
    cursor: default;
  }

  .plugin-settings-btn {
    flex: 1;
  }

  .pdf-btn {
    flex: 0 0 auto;
  }

  .pdf-btn-container {
    position: relative;
    display: inline-flex;
  }

  /* Options dialog layout */
  .options-dialog {
    width: min(94vw, 960px);
    max-height: 88vh;
  }

  .options-tab-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--lumo-space-m) var(--lumo-space-l);
    align-content: start;
  }

  .options-tab-panel-two-column {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }

  .select-row {
    display: flex;
    align-items: stretch;
    gap: var(--lumo-space-xs);
  }

  .select-row select {
    flex: 1;
    min-width: 0;
  }

  /* four items visible, the others by scrolling */
  .checkbox-list {
    max-height: calc(4 * 1.6em + 2 * var(--lumo-space-xs));
    overflow-y: auto;
    border: 1px solid var(--lumo-contrast-20pct);
    border-radius: var(--lumo-border-radius-m);
    padding: var(--lumo-space-xs) var(--lumo-space-s);
  }

  .checkbox-list-item {
    display: flex;
    align-items: center;
    min-height: 1.6em;
    line-height: 1.6em;
    gap: var(--lumo-space-xs);
    font-weight: normal;
    cursor: pointer;
  }

  .checkbox-list-empty {
    color: var(--lumo-secondary-text-color);
  }

  .checkbox-list-actions {
    display: flex;
    gap: var(--lumo-space-xs);
  }

  .disabled-option {
    opacity: 0.55;
    pointer-events: none;
  }

  @media (max-width: 768px) {
    .scoreboards-grid {
      grid-template-columns: 1fr;
    }

    .options-tab-panel-two-column {
      grid-template-columns: 1fr;
    }

    .version-stamp {
      display: none;
    }
  }

  .uploads-option {
    margin-bottom: var(--lumo-space-m);
  }
</style>