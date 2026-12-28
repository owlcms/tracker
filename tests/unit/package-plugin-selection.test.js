import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  addedPluginFiles,
  copyAddedFolders,
  prepareRuntimePackageJson,
  resolveSelection,
  shouldCopyWorkspaceEntry
} from '../../scripts/package-shared.js';

describe('Zip packaging plugin selection', () => {
  // the folders of a checkout, instead of those of this computer
  const root = mkdtempSync(join(tmpdir(), 'tracker-zip-'));
  const put = (file, text = '') => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  const addedDirs = [join(root, 'plugins'), join(root, 'extensions')];
  const resolve = (selection) => {
    const { standardPlugins, addedFolders } = resolveSelection({ addedDirs, ...selection });
    return { standard: Array.from(standardPlugins), added: addedFolders.map(({ name }) => name) };
  };

  beforeAll(() => {
    put('plugins/OBS/core/config.js', "export default { name: 'Stream Control', category: 'video' };");
    put('plugins/OBS/core/config-override.json5', 'mine');
    put('plugins/OBS/core/delivered/config-override.json5', 'delivered');
    put('plugins/OBS/core/lib/a.js');
    put('plugins/OBS/core/lib/a.test.js');
    put('plugins/OBS/core/tests/b.js');
    put('plugins/OBS/core/templates/Obs.json');
    put('plugins/OBS/instances/Generic/files/logo.svg');
    put('plugins/OBS/instances/my-meet/files/logo.svg');
    put('plugins/OBS/.gitignore', 'config-override.json5\n/instances/my-meet/\n');
    const git = (...args) => execFileSync('git', args, { cwd: join(root, 'plugins/OBS') });
    git('init', '-q');
    git('add', '.');
    git('add', '-f', 'core/delivered/config-override.json5');
    put('plugins/OBS/core/new.js'); // not added to git yet

    put('plugins/automedals/config.js', "export default { name: 'Auto Medals', category: 'documents', delegateTo: 'OBS/core' };");
    put('plugins/automedals/config-override.json5', 'mine');
    put('plugins/automedals/files/logo.svg');
    put('plugins/automedals/instances/my-meet/files/logo.svg');
    put('plugins/mine/config.js', "export default { name: 'Medal Count' };");
    put('plugins/medal-count/config-override.json5', 'only settings');
    put('extensions/France/\u00e9quipes/config.js', "export default { name: 'France - \u00c9quipes', category: 'team', delegateTo: 'teams/team-scoreboard' };");
    put('extensions/Lost/x/config.js', "export default { name: 'Lost', delegateTo: 'no/such' };");
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('builds in the standard plugins that are named, or that have the category', () => {
    expect(resolve({ selectedPlugins: ['Referee Assignments'] })).toEqual({ standard: ['documents/referee-assignments'], added: [] });
    const documents = resolve({ selectedPluginCategories: ['documents'] });
    expect(documents.standard).toContain('documents/referee-assignments');
    // automedals has this category too, but folders are added only by name
    expect(documents.added).toEqual([]);
    expect(resolve({ selectedPluginCategories: ['documents'], selectedFolders: ['mine'] })).toEqual({ standard: documents.standard, added: ['mine'] });
  });

  it('adds the folders that are named, wherever they are, with what they extend', () => {
    expect(resolve({ selectedFolders: ['obs', 'plugins/mine/'] })).toEqual({ standard: [], added: ['OBS', 'mine'] });
    expect(resolve({ selectedFolders: ['automedals'] }).added).toEqual(['automedals', 'OBS']);
    expect(resolve({ selectedFolders: ['France'] })).toEqual({ standard: ['teams/team-scoreboard'], added: ['France'] });
    expect(resolve({ selectedPlugins: ['france - equipes'] }).added).toEqual(['France']);
  });

  it('prefers a plugin of the plugins folder to the standard one with the same name', () => {
    expect(resolve({ selectedPlugins: ['Medal Count'] })).toEqual({ standard: [], added: ['mine'] });
  });

  it.each([
    [{ selectedFolders: ['streaming'] }, /folder not found.*streaming\. Available: automedals, France, Lost, mine, OBS$/],
    [{ selectedFolders: ['medal-count'] }, /folder not found/],
    [{ selectedPlugins: ['streaming'] }, /name not found: streaming/],
    [{ selectedPluginCategories: ['streaming'] }, /has the category streaming/],
    [{ selectedFolders: ['Lost'] }, /extends no\/such, which is not in this checkout/]
  ])('refuses %j', (selection, message) => {
    expect(() => resolve(selection)).toThrow(message);
  });

  it('builds only the standard plugins, all or those selected', () => {
    const all = resolveSelection({ includeStandard: true, selectedFolders: ['OBS'], addedDirs });
    expect(shouldCopyWorkspaceEntry('src/plugins/documents/referee-assignments/config.js', all)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/scoreboards/lifting-order/config.js', all)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/checkpoints/tests', all)).toBe(false);
    expect(shouldCopyWorkspaceEntry('src/plugins/checkpoints/helpers.data.test.js', all)).toBe(false);
    expect(shouldCopyWorkspaceEntry('plugins', all)).toBe(false);
    expect(shouldCopyWorkspaceEntry('extensions', all)).toBe(false);

    const documents = resolveSelection({ selectedPluginCategories: ['documents'], addedDirs });
    expect(shouldCopyWorkspaceEntry('src/plugins/documents', documents)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/documents/referee-assignments/config.js', documents)).toBe(true);
    expect(shouldCopyWorkspaceEntry('src/plugins/scoreboards/lifting-order/config.js', documents)).toBe(false);
  });

  it('adds what is in a repository as it is now, without what git ignores and the tests', () => {
    expect(addedPluginFiles(join(root, 'plugins/OBS'))).toEqual([
      'core/config.js', 'core/delivered/config-override.json5', 'core/lib/a.js', 'core/new.js', 'core/templates/Obs.json',
      'instances/Generic/files/logo.svg'
    ]);
  });

  it('adds the other folders without the settings and the competitions of the user', () => {
    expect(addedPluginFiles(join(root, 'plugins/automedals'))).toEqual(['config.js', 'files/logo.svg']);
  });

  it('puts the added files in the plugins folder of the package', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    copyAddedFolders(resolveSelection({ selectedFolders: ['France', 'OBS'], addedDirs }).addedFolders, join(root, 'package'));
    vi.restoreAllMocks();
    expect(existsSync(join(root, 'package/plugins/France/\u00e9quipes/config.js'))).toBe(true);
    expect(existsSync(join(root, 'package/plugins/OBS/core/config.js'))).toBe(true);
    expect(existsSync(join(root, 'package/plugins/OBS/.git'))).toBe(false);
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
