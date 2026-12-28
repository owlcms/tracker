/**
 * Shared packaging helpers for build-zip.js and release.js
 */

import fs from 'fs';
import path from 'path';
import https from 'https';
import readline from 'readline';
import { createHash } from 'crypto';
import { execFileSync, execSync, spawnSync } from 'child_process';
import { gt, prerelease, valid } from 'semver';
import { bundleDependencies } from './bundle-dependencies.js';

export function promptConfirmation(message) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.question(`${message} (y/N): `, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

export function resolveTrackerCoreDir() {
  return '../tracker-core';
}

export function linkLocalTrackerCore() {
  const coreDir = resolveTrackerCoreDir();
  if (!fs.existsSync(coreDir)) {
    throw new Error(`tracker-core directory not found at ${coreDir}`);
  }

  const scopeDir = path.join('node_modules', '@owlcms');
  const linkPath = path.join(scopeDir, 'tracker-core');
  fs.mkdirSync(scopeDir, { recursive: true });
  fs.rmSync(linkPath, { recursive: true, force: true });

  const relativeTarget = path.relative(scopeDir, coreDir);
  const linkType = process.platform === 'win32' ? 'junction' : 'dir';
  fs.symlinkSync(relativeTarget, linkPath, linkType);
  console.log(`✓ Linked ${linkPath} -> ${relativeTarget}`);
  return relativeTarget;
}

function getTrackerCoreDirtyStatus(coreDir = resolveTrackerCoreDir()) {
  const result = spawnSync('git', ['status', '--porcelain'], {
    cwd: coreDir,
    encoding: 'utf8',
    shell: false
  });

  if (result.error) {
    throw new Error(`Failed to check tracker-core working tree: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`Failed to check tracker-core working tree: ${(result.stderr || '').trim() || 'git status failed'}`);
  }

  return result.stdout.trim();
}

function trackerCoreDirtyPaths(statusText) {
  return statusText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const arrowIndex = line.indexOf('->');
      if (arrowIndex !== -1) {
        return line.slice(arrowIndex + 2).trim();
      }

      return line.substring(2).trim();
    });
}

// Unauthenticated GitHub API calls share a small per-IP rate limit on CI runners.
function githubApiHeaders() {
  const headers = {
    'User-Agent': 'owlcms-version-checker',
    'Accept': 'application/vnd.github.v3+json'
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function fetchLatestGitHubTag(owner, repo, { majorVersion = null } = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.github.com',
      path: `/repos/${owner}/${repo}/tags?per_page=100`,
      method: 'GET',
      headers: githubApiHeaders()
    };

    https.get(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`GitHub API returned ${res.statusCode}: ${data.substring(0, 200)}`));
          return;
        }

        try {
          const tags = JSON.parse(data);

          if (!Array.isArray(tags) || tags.length === 0) {
            reject(new Error('No tags found in repository'));
            return;
          }

          const validTags = tags
            .map(tag => tag.name)
            .map(name => name.replace(/^v/, ''))
            .filter(version => valid(version) && !prerelease(version)) // a pre-release must be asked for
            .filter(version => majorVersion == null || version.startsWith(`${majorVersion}.`))
            .sort((a, b) => (gt(a, b) ? -1 : gt(b, a) ? 1 : 0));

          if (validTags.length === 0) {
            reject(new Error(majorVersion == null
              ? 'No valid semver tags found'
              : `No valid ${majorVersion}.x semver tags found`));
            return;
          }

          resolve(validTags[0]);
        } catch (error) {
          reject(new Error(`Failed to parse GitHub API response: ${error.message}`));
        }
      });
    }).on('error', (error) => {
      reject(new Error(`Failed to fetch tags from GitHub: ${error.message}`));
    });
  });
}

export async function checkTagExists(owner, repo, tag) {
  const remote = `https://github.com/${owner}/${repo}.git`;
  const ref = `refs/tags/${tag}`;
  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const result = spawnSync('git', ['ls-remote', '--exit-code', '--refs', remote, ref], {
      encoding: 'utf8',
      shell: false
    });

    if (result.error) {
      throw new Error(`Failed to check remote tag '${tag}': ${result.error.message}`);
    }
    if (result.status === 2) {
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      continue;
    }
    if (result.status !== 0) {
      const detail = (result.stderr || '').trim() ||
        (result.signal ? `git was terminated by ${result.signal}` : `git exited with status ${result.status}`);
      throw new Error(`Failed to check remote tag '${tag}': ${detail}`);
    }

    if (!result.stdout.split(/\r?\n/).some((line) => line.split('\t')[1] === ref)) {
      throw new Error(`Failed to check remote tag '${tag}': git did not return the requested ref '${ref}'`);
    }
    return true;
  }
  return false;
}

export async function resolveTrackerCoreVersion({
  requestedVersion,
  requestedBranch,
  promptOnAuto = false,
  allowRelease = false
} = {}) {
  let trackerCoreVersion = requestedVersion;

  if (!trackerCoreVersion) {
    trackerCoreVersion = await fetchLatestGitHubTag('owlcms', 'tracker-core', { majorVersion: 2 });
    if (promptOnAuto) {
      const confirmed = await promptConfirmation(`Use tracker-core@${trackerCoreVersion}?`);
      if (!confirmed) {
        throw new Error('User cancelled version selection');
      }
    }
  }

  if (!/^2\./.test(trackerCoreVersion)) {
    throw new Error(`tracker v3 (main) requires a tracker-core 2.x version (got '${trackerCoreVersion}')`);
  }

  const exists = await checkTagExists('owlcms', 'tracker-core', trackerCoreVersion);
  if (!exists) {
    if (!allowRelease) {
      throw new Error(`tracker-core version '${trackerCoreVersion}' does not exist`);
    }

    const dirtyStatus = getTrackerCoreDirtyStatus();
    const dirtyPaths = trackerCoreDirtyPaths(dirtyStatus);
    const onlyReleaseNotesDirty =
      dirtyPaths.length === 1 && dirtyPaths[0] === 'ReleaseNotes.md';

    if (dirtyStatus && !onlyReleaseNotesDirty) {
      throw new Error(
        `tracker-core version '${trackerCoreVersion}' does not exist and ../tracker-core has uncommitted changes:\n${dirtyStatus}\n\nCommit or stash those changes before retrying deploy:fly.`
      );
    }

    if (!requestedBranch) {
      throw new Error(`tracker-core version '${trackerCoreVersion}' does not exist and no tracker-core branch was specified`);
    }

    const runRelease = await promptConfirmation(
      `tracker-core@${trackerCoreVersion} not found. Release it from branch ${requestedBranch} now?`
    );
    if (!runRelease) {
      throw new Error(`tracker-core version '${trackerCoreVersion}' not found`);
    }

    const releaseResult = spawnSync(
      path.resolve('../tracker-core/release.sh'),
      [trackerCoreVersion, requestedBranch],
      { stdio: 'inherit' }
    );
    if (releaseResult.status !== 0) {
      throw new Error(
        `tracker-core release failed for version ${trackerCoreVersion} on branch ${requestedBranch}`
      );
    }
    if (!await checkTagExists('owlcms', 'tracker-core', trackerCoreVersion)) {
      throw new Error(`tracker-core release completed but tag '${trackerCoreVersion}' is not visible on GitHub`);
    }
  }

  return trackerCoreVersion;
}

export function updateTrackerCoreDependency({ packageJsonPath, trackerCoreVersion }) {
  if (!packageJsonPath) {
    throw new Error('packageJsonPath is required to update tracker-core dependency');
  }
  updatePackageJsonDependency(packageJsonPath, trackerCoreVersion);
}

export function refreshPackageLock({ packageLockPath = 'package-lock.json' } = {}) {
  try {
    const packageLock = JSON.parse(fs.readFileSync(packageLockPath, 'utf8'));
    delete packageLock.packages?.['node_modules/@owlcms/tracker-core'];
    if (packageLock.dependencies) {
      delete packageLock.dependencies['@owlcms/tracker-core'];
    }
    fs.writeFileSync(packageLockPath, JSON.stringify(packageLock, null, 2) + '\n');
    console.log('✓ Removed stale tracker-core entry from package-lock.json');
  } catch (error) {
    console.log('⚠️  Could not modify package-lock.json (will try fresh install)');
  }

  console.log('\n📥 Updating package-lock.json...');
  execSync('npm install --package-lock-only', { stdio: 'inherit' });
  console.log('✓ package-lock.json updated (node_modules unchanged)');
}

export async function runVersionChecks({
  requestedVersion,
  requestedBranch,
  promptOnAuto = false,
  allowRelease = false,
  updatePackageJson = false,
  updatePackageLockFile = false,
  packageJsonPath = 'package.json',
  packageLockPath = 'package-lock.json'
} = {}) {
  const trackerCoreVersion = await resolveTrackerCoreVersion({
    requestedVersion,
    requestedBranch,
    promptOnAuto,
    allowRelease
  });

  if (updatePackageJson) {
    updateTrackerCoreDependency({ packageJsonPath, trackerCoreVersion });
    console.log(`✓ Updated ${packageJsonPath} to tracker-core@${trackerCoreVersion}`);
  }

  if (updatePackageLockFile) {
    refreshPackageLock({ packageLockPath });
  }

  return trackerCoreVersion;
}

export function updatePackageJsonDependency(filePath, trackerCoreVersion) {
  const pkg = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  pkg.dependencies = pkg.dependencies || {};
  pkg.dependencies['@owlcms/tracker-core'] = `github:owlcms/tracker-core#${trackerCoreVersion}`;
  fs.writeFileSync(filePath, JSON.stringify(pkg, null, 2) + '\n');
}

/**
 * Pack the tracker-core next to this repository, as it is now, for a package that is not released.
 * The packed file is put in packDir; returns its path and the version it declares.
 */
export function packLocalTrackerCore({ packDir, coreDir = resolveTrackerCoreDir() }) {
  if (!fs.existsSync(path.join(coreDir, 'package.json'))) {
    throw new Error(`tracker-core directory not found at ${coreDir}`);
  }
  fs.mkdirSync(packDir, { recursive: true });
  const output = execSync(`npm pack --silent --pack-destination "${path.resolve(packDir)}"`, {
    cwd: coreDir,
    encoding: 'utf8'
  });
  const { version } = JSON.parse(fs.readFileSync(path.join(coreDir, 'package.json'), 'utf8'));
  return { file: path.resolve(packDir, output.trim().split('\n').pop()), version };
}

// what changes nothing in a package
const NOT_PACKAGED = [':!*.md', ':!tests', ':!specifications', ':!docs', ':!.vscode', ':!.github'];

/**
 * The sources of a local package, in this repository and in tracker-core: for each, the last commit that matters, with
 * "+changes" when files are not committed; and a fingerprint of the contents. Files that git ignores are left out, so the
 * files made by the development server do not count.
 */
export function localSources(dirs = { tracker: '.', 'tracker-core': resolveTrackerCoreDir() }) {
  const hash = createHash('sha1');
  const sources = {};
  for (const [name, dir] of Object.entries(dirs)) {
    const git = (...args) => execFileSync('git', [...args, '--', '.', ...NOT_PACKAGED], { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const changes = git('status', '--porcelain').trim() ? '+changes' : '';
    sources[name] = `${git('log', '-1', '--format=%h', '--abbrev=10').trim() || 'none'}${changes}`;
    hash.update(`${name} ${sources[name]}\n`);
    for (const file of new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'))) {
      const source = path.join(dir, file);
      if (!file || !fs.statSync(source, { throwIfNoEntry: false })?.isFile()) continue;
      const content = fs.readFileSync(source);
      hash.update(`${file} ${content.length}\n`).update(content);
    }
  }
  return { ...sources, fingerprint: hash.digest('hex') };
}

function setTrackerCoreDependency(filePath, value) {
  const pkg = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  pkg.dependencies = { ...pkg.dependencies, '@owlcms/tracker-core': value };
  fs.writeFileSync(filePath, JSON.stringify(pkg, null, 2) + '\n');
}

export function prepareRuntimePackageJson(filePath) {
  const pkg = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  delete pkg.devDependencies;
  fs.writeFileSync(filePath, JSON.stringify(pkg, null, 2) + '\n');
}

function listDirectoryNames(rootDir) {
  if (!fs.existsSync(rootDir)) return [];

  return fs.readdirSync(rootDir)
    .filter((entry) => fs.statSync(path.join(rootDir, entry)).isDirectory())
    .sort((a, b) => a.localeCompare(b));
}

function stripDiacritics(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function getAliasKeys(value) {
  const normalized = value.replace(/\\/g, '/').trim().toLowerCase();
  const asciiNormalized = stripDiacritics(normalized);
  const compact = asciiNormalized.replace(/[^a-z0-9/]+/g, '');
  return Array.from(new Set([normalized, asciiNormalized, compact].filter(Boolean)));
}

function matchesLabel(label, wanted) {
  const keys = getAliasKeys(wanted);
  return getAliasKeys(label || '').some((key) => keys.includes(key));
}

function extractConfigValue(configContent, key) {
  const match = configContent.match(new RegExp(`${key}\\s*:\\s*['"]([^'"]+)['"]`));
  return match ? match[1].trim() : null;
}

const isGitCheckout = (dir) => fs.existsSync(path.join(dir, '.git')); // a folder in a clone, a file in a worktree

// what a plugin folder has besides its code
const NOT_PLUGINS = new Set(['node_modules', 'tests', 'uploads', 'files', 'private', 'instances']);

// where the plugins that can be added to a package are
const ADDED_DIRS = ['plugins', 'extensions'];

/** The plugins in a folder, at any depth: those that have a config.js. pluginPath starts with prefix. */
function findPlugins(dir, prefix) {
  const plugins = [];
  const configPath = path.join(dir, 'config.js');
  if (fs.existsSync(configPath)) {
    const content = fs.readFileSync(configPath, 'utf8');
    plugins.push({
      pluginPath: prefix,
      name: extractConfigValue(content, 'name') || path.posix.basename(prefix),
      category: extractConfigValue(content, 'category'),
      delegateTo: extractConfigValue(content, 'delegateTo')
    });
  }
  for (const name of listDirectoryNames(dir)) {
    if (name.startsWith('.') || NOT_PLUGINS.has(name)) continue;
    plugins.push(...findPlugins(path.join(dir, name), `${prefix}/${name}`));
  }
  return plugins;
}

/** The plugins that are built in the tracker. Repositories cloned inside src/plugins are not part of it. */
function discoverStandardPlugins(rootDir) {
  return listDirectoryNames(rootDir)
    .filter((name) => !isGitCheckout(path.join(rootDir, name)))
    .flatMap((name) => findPlugins(path.join(rootDir, name), name));
}

/**
 * The folders that can be added to a package: those of plugins/ that have a plugin, not only saved settings, and the
 * repositories cloned in extensions/. The first one with a name is used.
 */
function discoverAddedFolders(rootDirs = ADDED_DIRS) {
  const folders = new Map();
  for (const rootDir of rootDirs) {
    for (const name of listDirectoryNames(rootDir)) {
      if (name.startsWith('.') || folders.has(name)) continue;
      const dir = path.join(rootDir, name);
      const plugins = findPlugins(dir, name);
      if (plugins.length > 0) folders.set(name, { name, dir, plugins });
    }
  }
  return Array.from(folders.values());
}

/** The names that --checkout accepts. */
export const addableFolderNames = () => discoverAddedFolders().map(({ name }) => name).sort((a, b) => a.localeCompare(b));

/**
 * What goes in a package.
 * @param {object} selection
 * @param {boolean} [selection.includeStandard] all the plugins that are built in the tracker
 * @param {string[]} [selection.selectedFolders] folders of plugins/ or extensions/
 * @param {string[]} [selection.selectedPlugins] names shown on the cards
 * @param {string[]} [selection.selectedPluginCategories] categories of standard plugins; the folders are added only by name
 * @returns {{ includeStandard: boolean, standardPlugins: Set<string>, addedFolders: Array<{ name: string, dir: string }> }}
 *   standardPlugins: the paths in src/plugins to build in, when they are not all there;
 *   addedFolders: what is copied as files in the plugins folder of the package
 */
export function resolveSelection({
  includeStandard = false,
  selectedFolders = [],
  selectedPlugins = [],
  selectedPluginCategories = [],
  standardDir = 'src/plugins',
  addedDirs = ADDED_DIRS
} = {}) {
  const standard = discoverStandardPlugins(standardDir);
  const folders = discoverAddedFolders(addedDirs);
  const candidates = [
    ...standard.map((plugin) => ({ plugin })),
    ...folders.flatMap((folder) => folder.plugins.map((plugin) => ({ plugin, folder })))
  ];
  const standardPlugins = new Set();
  const added = new Set();
  const errors = [];

  const add = ({ plugin, folder }) => {
    if (folder) addFolder(folder);
    else standardPlugins.add(plugin.pluginPath);
  };
  // with what its plugins extend
  const addFolder = (folder) => {
    if (added.has(folder)) return;
    added.add(folder);
    for (const { delegateTo } of folder.plugins) {
      if (!delegateTo) continue;
      const base = candidates.find(({ plugin }) => plugin.pluginPath === delegateTo);
      if (base) add(base);
      else errors.push(`${folder.dir} extends ${delegateTo}, which is not in this checkout.`);
    }
  };

  const list = (values) => Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b)).join(', ') || '(none)';

  for (const wanted of selectedFolders) {
    const name = wanted.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^(src\/plugins|plugins|extensions)\//, '').replace(/\/$/, '');
    const folder = folders.find((candidate) => matchesLabel(candidate.name, name));
    if (folder) addFolder(folder);
    else errors.push(`Requested folder not found in ${addedDirs.join(' or ')}: ${wanted}. Available: ${list(folders.map((candidate) => candidate.name))}`);
  }
  for (const wanted of selectedPlugins) {
    const named = candidates.filter(({ plugin }) => matchesLabel(plugin.name, wanted));
    // a plugin of the plugins folder is used instead of a standard one
    const matches = named.some(({ folder }) => folder) ? named.filter(({ folder }) => folder) : named;
    if (matches.length === 1) add(matches[0]);
    else if (matches.length > 1) errors.push(`Several plugins are named ${wanted}: ${matches.map(({ plugin }) => plugin.pluginPath).join(', ')}`);
    else errors.push(`Requested plugin name not found: ${wanted}. Available plugin names: ${list(candidates.map(({ plugin }) => plugin.name))}`);
  }
  for (const wanted of selectedPluginCategories) {
    const matches = standard.filter((plugin) => matchesLabel(plugin.category, wanted));
    matches.forEach((plugin) => standardPlugins.add(plugin.pluginPath));
    if (matches.length === 0) errors.push(`No standard plugin has the category ${wanted}. Available categories: ${list(standard.map((plugin) => plugin.category))}`);
  }
  if (errors.length > 0) throw new Error(errors.join('\n'));

  return { includeStandard, standardPlugins, addedFolders: Array.from(added, ({ name, dir }) => ({ name, dir })) };
}

function pathMatchesAllowedRoots(normalized, allowedRoots) {
  return Array.from(allowedRoots).some((root) => normalized === root || normalized.startsWith(`${root}/`) || root.startsWith(`${normalized}/`));
}

function isPluginTestPath(parts) {
  const testDirNames = new Set(['test', 'tests', '__tests__']);
  const basename = parts[parts.length - 1] || '';

  return parts.some((part) => testDirNames.has(part))
    || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(basename);
}

export function shouldCopyWorkspaceEntry(relativePath, selection) {
  const parts = relativePath.split(path.sep).join('/').split('/').filter(Boolean);

  if (parts.length === 0) {
    return true;
  }

  if (parts.includes('.git')) {
    return false;
  }

  // plugins, cache and local are the user's own, on this computer. What is added from plugins and extensions is not built.
  if (['plugins', 'extensions', 'cache', 'local', 'node_modules', 'build', 'dist', '.svelte-kit', '.vite', '.idea', '.vscode'].includes(parts[0])) {
    return false;
  }

  if (parts[0] === 'src' && parts[1] === 'plugins') {
    if (parts.length <= 2) return true;
    if (isPluginTestPath(parts.slice(2)) || isGitCheckout(path.join('src', 'plugins', parts[2]))) {
      return false;
    }
    return selection.includeStandard || pathMatchesAllowedRoots(parts.slice(2).join('/'), selection.standardPlugins);
  }

  return true;
}

/**
 * The files of a plugin folder to put in a package, relative to it. In a repository: the files as they are now, except those
 * that git ignores, such as the settings saved on this computer. Elsewhere: all but the settings and the competitions, which
 * belong to the user.
 */
export function addedPluginFiles(dir) {
  const walk = (relative) => fs.readdirSync(path.join(dir, relative)).flatMap((name) => {
    const file = relative ? `${relative}/${name}` : name;
    if (!fs.statSync(path.join(dir, file)).isDirectory()) return name === 'config-override.json5' ? [] : [file];
    return ['node_modules', 'private', 'uploads', 'instances'].includes(name) ? [] : walk(file);
  });
  const files = isGitCheckout(dir)
    ? execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      .split('\0').filter((file) => file && fs.statSync(path.join(dir, file), { throwIfNoEntry: false })?.isFile())
    : walk('');
  return Array.from(new Set(files)).filter((file) => {
    const parts = file.split('/');
    return !parts.some((part) => part.startsWith('.')) && !isPluginTestPath(parts);
  }).sort();
}

/** Put the added plugins in the plugins folder of a package, as files: the tracker prepares them when it starts. */
export function copyAddedFolders(addedFolders, packageDir) {
  for (const { name, dir } of addedFolders) {
    const files = addedPluginFiles(dir);
    for (const file of files) {
      const destination = path.join(packageDir, 'plugins', name, file);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(path.join(dir, file), destination);
    }
    console.log(`✓ Added plugins/${name} (${files.length} files, from ${dir})`);
  }
}

function copyWorkspaceForBuild(sourceRoot, workspaceRoot, selection) {
  const copyRecursive = (currentSourceDir, currentDestDir, relativeDir = '') => {
    fs.mkdirSync(currentDestDir, { recursive: true });

    for (const entry of fs.readdirSync(currentSourceDir, { withFileTypes: true })) {
      const entrySourcePath = path.join(currentSourceDir, entry.name);
      const entryRelativePath = relativeDir ? path.join(relativeDir, entry.name) : entry.name;

      if (!shouldCopyWorkspaceEntry(entryRelativePath, selection)) {
        continue;
      }

      const entryDestPath = path.join(currentDestDir, entry.name);
      if (entry.isDirectory()) {
        copyRecursive(entrySourcePath, entryDestPath, entryRelativePath);
      } else {
        fs.mkdirSync(path.dirname(entryDestPath), { recursive: true });
        fs.copyFileSync(entrySourcePath, entryDestPath);
      }
    }
  };

  copyRecursive(sourceRoot, workspaceRoot);
}

function linkBuildWorkspaceNodeModules(repoRoot, workspaceRoot) {
  const sourceNodeModules = path.join(repoRoot, 'node_modules');
  const workspaceNodeModules = path.join(workspaceRoot, 'node_modules');

  if (!fs.existsSync(sourceNodeModules)) {
    throw new Error(`Required dependency directory not found: ${sourceNodeModules}`);
  }

  if (fs.existsSync(workspaceNodeModules)) {
    fs.rmSync(workspaceNodeModules, { recursive: true, force: true });
  }

  fs.symlinkSync(sourceNodeModules, workspaceNodeModules, process.platform === 'win32' ? 'junction' : 'dir');
}

/** The libraries that the config.js files of these folders ask for in additionalDependencies. */
function scanPluginDependencies(dirs) {
  const deps = new Set();
  for (const dir of dirs) scanPluginDir(dir, deps);
  return Array.from(deps);
}

function copyDir(src, dest) {
	fs.mkdirSync(dest, { recursive: true });
	const files = fs.readdirSync(src);
	files.forEach(file => {
		const srcPath = path.join(src, file);
		const destPath = path.join(dest, file);
		if (fs.statSync(srcPath).isDirectory()) {
			copyDir(srcPath, destPath);
		} else {
			fs.copyFileSync(srcPath, destPath);
		}
	});
}

/**
 * Scan a directory for plugins with config.js containing additionalDependencies
 */
function scanPluginDir(dir, deps) {
  if (!fs.existsSync(dir)) return;
  
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    const entryPath = path.join(dir, entry);
    if (!fs.statSync(entryPath).isDirectory()) continue;
    
    const configPath = path.join(entryPath, 'config.js');
    if (!fs.existsSync(configPath)) continue;
    
    try {
      const configContent = fs.readFileSync(configPath, 'utf8');
      
      // Look for additionalDependencies array in the config
      const match = configContent.match(/additionalDependencies\s*:\s*\[([^\]]*)\]/);
      if (match) {
        const depsArray = match[1]
          .split(',')
          .map(s => s.trim().replace(/['"]/g, ''))
          .filter(s => s.length > 0);
        
        for (const dep of depsArray) {
          deps.add(dep);
          console.log(`  📎 ${entry} requires: ${dep}`);
        }
      }
    } catch (err) {
      console.log(`  ⚠️ Could not parse ${entry}/config.js: ${err.message}`);
    }
  }
}

export async function buildAndPackage({
  distDir,
  version,
  trackerCoreVersion,
  localTrackerCore = false,
  sources = null,
  updateDistDependency = true,
  selection
}) {
  const DIST_DIR = distDir || 'dist/package';
  const BUILD_WORKSPACE_DIR = path.join('dist', 'build-workspace');
  const repoRoot = process.cwd();

  // Ensure dist directory exists
  fs.mkdirSync('dist', { recursive: true });

  if (fs.existsSync(BUILD_WORKSPACE_DIR)) {
    fs.rmSync(BUILD_WORKSPACE_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(BUILD_WORKSPACE_DIR, { recursive: true });
  copyWorkspaceForBuild(repoRoot, BUILD_WORKSPACE_DIR, selection);
  linkBuildWorkspaceNodeModules(repoRoot, BUILD_WORKSPACE_DIR);

  try {
    // Clean dist directory
    if (fs.existsSync(DIST_DIR)) {
      fs.rmSync(DIST_DIR, { recursive: true });
    }
    fs.mkdirSync(DIST_DIR, { recursive: true });

    // Remove experimental plugins (manual runs)
    if (fs.existsSync(path.join(BUILD_WORKSPACE_DIR, 'src/plugins/experiments'))) {
      fs.rmSync(path.join(BUILD_WORKSPACE_DIR, 'src/plugins/experiments'), { recursive: true });
      console.log('✓ Removed src/plugins/experiments');
    }

    // Build application in isolated workspace to avoid mutating the live repo
    console.log('\n🏗️  Building application...');
    execSync('npm run build', {
      cwd: BUILD_WORKSPACE_DIR,
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=4096',
        PATH: `${path.join(repoRoot, 'node_modules', '.bin')}${path.delimiter}${process.env.PATH || ''}`
      }
    });

    // Remove pre-compressed files (server-side only)
    execSync("find build/client -name '*.gz' -delete", { cwd: BUILD_WORKSPACE_DIR, stdio: 'inherit' });
    execSync("find build/client -name '*.br' -delete", { cwd: BUILD_WORKSPACE_DIR, stdio: 'inherit' });
    execSync("find build -name '*.map' -delete", { cwd: BUILD_WORKSPACE_DIR, stdio: 'inherit' });
    console.log('✓ Removed .gz, .br and .map files from build');

    // Copy required files
    const filesToCopy = [
      'start-with-ws.js',
      'package.json'
    ];

    filesToCopy.forEach(file => {
      const sourcePath = path.join(BUILD_WORKSPACE_DIR, file);
      if (fs.existsSync(sourcePath)) {
        fs.copyFileSync(sourcePath, path.join(DIST_DIR, file));
        console.log(`✓ Copied ${file}`);
      }
    });

    // Update tracker-core dependency inside the packaged copy
    let localCore = null;
    if (localTrackerCore) {
      localCore = packLocalTrackerCore({ packDir: path.join(BUILD_WORKSPACE_DIR, 'tracker-core-pack') });
      setTrackerCoreDependency(path.join(DIST_DIR, 'package.json'), `file:${localCore.file}`);
      console.log(`✓ Packed ../tracker-core (${localCore.version}) as it is now`);
    } else if (updateDistDependency && trackerCoreVersion) {
      updatePackageJsonDependency(path.join(DIST_DIR, 'package.json'), trackerCoreVersion);
      console.log(`✓ Set tracker-core@${trackerCoreVersion} in packaged package.json`);
    }
    prepareRuntimePackageJson(path.join(DIST_DIR, 'package.json'));
    console.log('✓ Removed development dependencies from packaged package.json');

    // Copy build directory
    copyDir(path.join(BUILD_WORKSPACE_DIR, 'build'), path.join(DIST_DIR, 'build'));
    console.log('✓ Copied build/');

    copyAddedFolders(selection.addedFolders, DIST_DIR);

    // Install production dependencies only
    console.log('\n📥 Installing production dependencies...');
    execSync(`npm install --omit=dev --prefix ${DIST_DIR} --no-package-lock --no-save`, { stdio: 'inherit' });

    // Scan source plugins for additional dependencies and install them
    const builtPluginsDir = path.join(BUILD_WORKSPACE_DIR, 'src/plugins');
    const workspaceAdditionalDeps = scanPluginDependencies([
      ...listDirectoryNames(builtPluginsDir).map((name) => path.join(builtPluginsDir, name)),
      path.join(DIST_DIR, 'plugins'), // a config.js at the top of a folder
      ...selection.addedFolders.map(({ name }) => path.join(DIST_DIR, 'plugins', name))
    ]);
    if (workspaceAdditionalDeps.length > 0) {
      console.log(`\n📦 Installing plugin additional dependencies: ${workspaceAdditionalDeps.join(', ')}`);
      execSync(`npm install --omit=dev --prefix ${DIST_DIR} --no-package-lock --no-save ${workspaceAdditionalDeps.join(' ')}`, { stdio: 'inherit' });
    }

    // The packed file is not kept, so the package only states the version
    if (localCore) {
      setTrackerCoreDependency(path.join(DIST_DIR, 'package.json'), localCore.version);
    }

    // Remove any accidental self-dependency (prevents recursive packaging)
    const selfDepPath = path.join(DIST_DIR, 'node_modules', 'owlcms-tracker');
    if (fs.existsSync(selfDepPath)) {
      fs.rmSync(selfDepPath, { recursive: true });
      console.log('✓ Removed nested node_modules/owlcms-tracker');
    }
    const lockPath = path.join(DIST_DIR, 'package-lock.json');
    if (fs.existsSync(lockPath)) {
      fs.rmSync(lockPath);
      console.log('✓ Removed package-lock.json from package');
    }

    const runtimePackage = JSON.parse(fs.readFileSync(path.join(DIST_DIR, 'package.json'), 'utf8'));
    await bundleDependencies(DIST_DIR, [...Object.keys(runtimePackage.dependencies), ...workspaceAdditionalDeps]);
    console.log('✓ Bundled the libraries in node_modules');

    // Nothing is installed from this file: it states what the package is and what it was made from
    fs.writeFileSync(path.join(DIST_DIR, 'package.json'), `${JSON.stringify({
      name: runtimePackage.name,
      version: runtimePackage.version,
      private: true,
      type: runtimePackage.type,
      ...(sources ? { madeFrom: sources } : {})
    }, null, 2)}\n`);

    // Create zip
    console.log('\n📦 Creating ZIP archive...');
    const zipName = version ? `owlcms-tracker_${version}.zip` : 'owlcms-tracker.zip';

    if (fs.existsSync(`dist/${zipName}`)) {
      fs.unlinkSync(`dist/${zipName}`);
    }

    const isWindows = process.platform === 'win32';
    if (isWindows) {
      const sevenZipPath = fs.existsSync('C:/Program Files/7-Zip/7z.exe')
        ? '"C:/Program Files/7-Zip/7z.exe"'
        : '7z';
      try {
        execSync(`${sevenZipPath} a -tzip ../${zipName} .`, { cwd: DIST_DIR, stdio: 'inherit' });
      } catch {
        execSync(`powershell -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${DIST_DIR}', 'dist/${zipName}')"`, { stdio: 'inherit' });
      }
    } else {
      execSync(`cd ${DIST_DIR} && zip -r ../${zipName} .`, { stdio: 'inherit' });
    }

    console.log(`\n✅ Package created: dist/${zipName}`);

    const stats = fs.statSync(`dist/${zipName}`);
    console.log(`   Size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
  } finally {
    if (fs.existsSync(BUILD_WORKSPACE_DIR)) {
      fs.rmSync(BUILD_WORKSPACE_DIR, { recursive: true, force: true });
    }
  }
}
