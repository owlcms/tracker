import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

import {
  computeBuildSelection,
  isCustomBuild,
  prepareRuntimePackageJson,
  resolveSelectedPlugins,
  shouldCopyWorkspaceEntry
} from '../../scripts/package-shared.js';

describe('Zip packaging plugin selection', () => {
  it('resolves plugins by configured category or display name', () => {
    const byCategory = resolveSelectedPlugins({ selectedPluginCategories: ['documents'] });
    const byDisplayName = resolveSelectedPlugins({ selectedPlugins: ['Referee Assignments'] });

    expect(Array.from(byCategory.selectedStandardPluginPaths)).toContain('documents/referee-assignments');
    expect(Array.from(byDisplayName.selectedStandardPluginPaths)).toEqual(['documents/referee-assignments']);
  });

  it('narrows copied standard plugins to the explicit list', () => {
    const explicitPluginSelection = resolveSelectedPlugins({ selectedPluginCategories: ['documents'] });
    const selection = computeBuildSelection({
      selectedSubmodules: [],
      explicitPluginSelection,
      includeStandard: false,
      allowedExtensionDirs: []
    });

    expect(shouldCopyWorkspaceEntry('src/plugins/documents', true, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/documents/referee-assignments/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/scoreboards/lifting-order/config.js', false, selection)).toBe(false);
    expect(shouldCopyWorkspaceEntry('src/plugins/teams/team-scoreboard/config.js', false, selection)).toBe(false);
  });

  it('includes default-checkout standard plugins when standard is enabled', () => {
    const selection = computeBuildSelection({
      selectedSubmodules: [],
      explicitPluginSelection: resolveSelectedPlugins(),
      includeStandard: true,
      allowedExtensionDirs: []
    });

    expect(shouldCopyWorkspaceEntry('src/plugins/documents/referee-assignments/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/scoreboards/lifting-order/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/books/iwf-startbook/tests', true, selection)).toBe(false);
    expect(shouldCopyWorkspaceEntry('src/plugins/books/iwf-startbook/tests/iwf-startbook-options.test.js', false, selection)).toBe(false);
    expect(shouldCopyWorkspaceEntry('src/plugins/books/iwf-startbook/helpers.data.test.js', false, selection)).toBe(false);
  });

  it('does not treat submodule names as plugin selectors', () => {
    expect(() => resolveSelectedPlugins({ selectedPluginCategories: ['streaming'] }))
      .toThrow(/Requested plugin category\(s\) not found: streaming/);
  });

  const hasBooks = existsSync('src/plugins/books/iwf-startbook/config.js') && existsSync('src/plugins/books/iwf-results/config.js');
  const hasOBS = existsSync('src/plugins/OBS/stream-control/config.js');
  const hasFranceTeamsExtension = existsSync('extensions/France/\u00e9quipes/config.js') && existsSync('src/plugins/teams/team-scoreboard/config.js');

  it.skipIf(!(hasBooks && hasOBS))('maps categories to their backing plugin submodules', () => {
    const explicitPluginSelection = resolveSelectedPlugins({
      selectedPluginCategories: ['documents', 'video']
    });
    const selection = computeBuildSelection({
      selectedSubmodules: [],
      explicitPluginSelection,
      includeStandard: false,
      allowedExtensionDirs: []
    });

    expect(Array.from(explicitPluginSelection.selectedPluginSubmoduleTopLevels).sort()).toEqual(['OBS', 'books']);
    expect(shouldCopyWorkspaceEntry('src/plugins/books/iwf-startbook/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/OBS/stream-control/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/scoreboards/lifting-order/config.js', false, selection)).toBe(false);
  });

  it.skipIf(!(hasBooks && hasOBS))('leaves nested plugin checkouts out of a standard build', () => {
    const standard = computeBuildSelection({
      selectedSubmodules: [],
      explicitPluginSelection: resolveSelectedPlugins(),
      includeStandard: true,
      allowedExtensionDirs: []
    });

    expect(shouldCopyWorkspaceEntry('src/plugins/books', true, standard)).toBe(false);
    expect(shouldCopyWorkspaceEntry('src/plugins/books/iwf-results/config.js', false, standard)).toBe(false);
    expect(shouldCopyWorkspaceEntry('src/plugins/OBS/stream-control/config.js', false, standard)).toBe(false);

    const withBooks = computeBuildSelection({
      selectedSubmodules: [],
      selectedCheckouts: ['books'],
      explicitPluginSelection: resolveSelectedPlugins(),
      includeStandard: true,
      allowedExtensionDirs: []
    });

    expect(shouldCopyWorkspaceEntry('src/plugins/books/iwf-results/config.js', false, withBooks)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/OBS/stream-control/config.js', false, withBooks)).toBe(false);
    expect(shouldCopyWorkspaceEntry('src/plugins/books/.git', true, withBooks)).toBe(false);
  });

  it.skipIf(!hasBooks || existsSync('.gitmodules'))('selects a nested clone with --checkout, not --submodule', () => {
    expect(() => computeBuildSelection({ selectedSubmodules: ['books'], includeStandard: true }))
      .toThrow(/Requested submodule\(s\) not found: books/);
  });

  it.skipIf(!(hasBooks && hasOBS))('adds selected category extras on top of standard plugins when standard is enabled', () => {
    const explicitPluginSelection = resolveSelectedPlugins({ selectedPluginCategories: ['video'] });
    const selection = computeBuildSelection({
      selectedSubmodules: [],
      explicitPluginSelection,
      includeStandard: true,
      allowedExtensionDirs: []
    });

    expect(shouldCopyWorkspaceEntry('src/plugins/OBS/stream-control/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/scoreboards/lifting-order/config.js', false, selection)).toBe(true);
  });

  it.skipIf(!hasFranceTeamsExtension)('includes an extension and its delegated base plugin', () => {
    const explicitPluginSelection = resolveSelectedPlugins({ selectedPlugins: ['France - \u00c9quipes'] });
    const selection = computeBuildSelection({
      selectedSubmodules: [],
      explicitPluginSelection,
      includeStandard: false,
      allowedExtensionDirs: Array.from(explicitPluginSelection.selectedExtensionSubmoduleTopLevels)
    });

    expect(Array.from(explicitPluginSelection.selectedExtensionSubmoduleTopLevels)).toEqual(['France']);
    expect(Array.from(explicitPluginSelection.selectedStandardPluginPaths)).toEqual(['teams/team-scoreboard']);
    expect(shouldCopyWorkspaceEntry('extensions/France/\u00e9quipes/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/teams/team-scoreboard/config.js', false, selection)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/documents/referee-assignments/config.js', false, selection)).toBe(false);
  });

  it.skipIf(!hasFranceTeamsExtension)('includes extension selections by configured category', () => {
    const explicitPluginSelection = resolveSelectedPlugins({ selectedPluginCategories: ['team'] });

    expect(Array.from(explicitPluginSelection.selectedExtensionSubmoduleTopLevels)).toContain('France');
    expect(Array.from(explicitPluginSelection.selectedStandardPluginPaths)).toContain('teams/team-scoreboard');
  });

  it('marks any build other than plain standard as custom', () => {
    expect(isCustomBuild({ includeStandard: true })).toBe(false);
    expect(isCustomBuild({ includeStandard: false })).toBe(true);
    expect(isCustomBuild({ includeStandard: true, selectedPlugins: ['Referee Assignments'] })).toBe(true);
    expect(isCustomBuild({ includeStandard: true, selectedPluginCategories: ['documents'] })).toBe(true);
    expect(isCustomBuild({ includeStandard: true, selectedSubmodules: ['books'] })).toBe(true);
    expect(isCustomBuild({ includeStandard: true, selectedCheckouts: ['books'] })).toBe(true);
  });

  it('removes development dependencies from the runtime package manifest', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'tracker-runtime-package-'));
    const packageJsonPath = join(tempDir, 'package.json');

    try {
      writeFileSync(packageJsonPath, JSON.stringify({
        name: 'owlcms-tracker',
        scripts: { preview: 'node start-with-ws.js' },
        dependencies: { '@owlcms/tracker-core': 'github:owlcms/tracker-core#1.17.1' },
        devDependencies: { vitest: '^4.0.13' }
      }));

      prepareRuntimePackageJson(packageJsonPath);

      const runtimePackage = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
      expect(runtimePackage.devDependencies).toBeUndefined();
      expect(runtimePackage.dependencies).toEqual({
        '@owlcms/tracker-core': 'github:owlcms/tracker-core#1.17.1'
      });
      expect(runtimePackage.scripts.preview).toBe('node start-with-ws.js');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});