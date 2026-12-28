import fs from 'fs';
import { valid } from 'semver';

import { addableFolderNames, buildAndPackage, localSources, resolveSelection, runVersionChecks } from './package-shared.js';

const packageJson = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const DEFAULT_TRACKER_VERSION = packageJson.version;

class UsageError extends Error {}

function parseArgs(argv) {
  const flags = new Set();
  const options = new Map();
  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }

    const eqIndex = arg.indexOf('=');
    if (eqIndex !== -1) {
      const key = arg.slice(0, eqIndex);
      const value = arg.slice(eqIndex + 1);
      const existing = options.get(key) || [];
      existing.push(value);
      options.set(key, existing);
      continue;
    }

    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      const existing = options.get(arg) || [];
      existing.push(next);
      options.set(arg, existing);
      i += 1;
      continue;
    }

    flags.add(arg);
  }

  return { flags, options, positional };
}

function parseCsvOption(values) {
  return (values || [])
    .flatMap((value) => value.split(','))
    .map((item) => item.trim())
    .filter(Boolean);
}

function printUsage() {
  console.log(`Usage: npm run zip -- [version] [tracker-core-version] [selectors]

The first -- is required by npm. It passes the version and selector options to this script.
The version becomes the ZIP filename by default, for example dist/owlcms-tracker_2.18.0.zip.
Use --timestamp to append timestamp metadata, for example dist/owlcms-tracker_2.18.0+2026-05-12.14h37.zip.

Package name metadata:
  --name <metadata>
      Add metadata to the ZIP version name. Metadata is
      sanitized for Windows filenames and control panel install parsing. Underscores become
      hyphens because the control panel extracts the version after the last underscore.

    --local
      Make a package for tests on this computer. ../tracker-core is packed as it is now, uncommitted
      changes included, instead of a released version. Nothing is looked up on GitHub or released.
      -local is added to the version. Nothing is done when no source file changed since the last one;
      delete the ZIP to have it made again.

    --timestamp
      Add timestamp metadata after any --name metadata.

Selectors:
  --standard
      Build in all the standard plugins. This is the default when nothing is selected.

  --checkout <folder>[,<folder>...]
  --checkouts, --submodule and --submodules are the same
      Add folders of plugins/ or extensions/, such as OBS, books or France. They are
      not built: their files are put in the plugins folder of the package, where they
      can be changed. In a git repository, the files that git ignores are left out, such as
      your saved settings.

  --include <name>[,<name>...]
      Add plugins by display name. A standard plugin is built in, and one from plugins/ or
      extensions/ has its whole folder added, as with --checkout.

  --include-category <category>[,<category>...]
  --include-categories <category>[,<category>...]
      Build in the standard plugins of these config.js categories. Nothing is added from plugins/
      or extensions/: use --checkout for that.

  --help
      Show this message.

Examples:
  npm run zip -- --standard
  npm run zip -- --standard --local
      package for tests on this computer, with ../tracker-core; not a release
  npm run zip -- 4.0.0 --name comp --include-categories documents,jury
      only the standard plugins of the documents and jury categories
  npm run zip -- 2.17.2 --include "France - Équipes"
      include according to the display name
  npm run zip -- 2.17.2 --standard --checkout books --checkout OBS
      add plugins/books and plugins/OBS to the standard kit`);
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function formatPackageTimestamp(date = new Date()) {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());

  return `${year}-${month}-${day}.${hours}h${minutes}`;
}

function sanitizeMetadataPart(value) {
  const sanitized = String(value || '')
    .normalize('NFC')
    .trim()
    .replace(/\+/g, '.')
    .replace(/\s+/g, '-')
    .replace(/[<>:"/\\|?*\u0000-\u001F_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/\.+/g, '.')
    .replace(/^[.-]+|[.-]+$/g, '');

  if (!sanitized) {
    throw new UsageError(`Package name metadata cannot be empty after sanitizing: ${value}`);
  }

  return sanitized;
}

function addPackageMetadata(version, metadataValues, { includeTimestamp = true } = {}) {
  const plusIndex = version.indexOf('+');
  const baseVersion = plusIndex === -1 ? version : version.slice(0, plusIndex);
  const existingMetadata = plusIndex === -1 ? '' : version.slice(plusIndex + 1);

  if (!valid(baseVersion)) {
    throw new UsageError(`Version '${baseVersion}' is not valid semver.`);
  }

  const metadataParts = [];
  if (existingMetadata) {
    metadataParts.push(sanitizeMetadataPart(existingMetadata));
  }
  metadataParts.push(...metadataValues.map(sanitizeMetadataPart));
  if (includeTimestamp) {
    metadataParts.push(formatPackageTimestamp());
  }

  if (metadataParts.length === 0) {
    return baseVersion;
  }

  return `${baseVersion}+${metadataParts.join('.')}`;
}

function addLocalSuffix(version) {
  const [base, metadata] = version.split('+');
  return `${base}-local${metadata ? `+${metadata}` : ''}`;
}

function validateSelectorArgs(parsed) {
  const allowedFlags = new Set(['--standard', '--local', '--timestamp', '--help']);
  const allowedOptions = new Set([
    '--include',
    '--include-category',
    '--include-categories',
    '--name',
    '--submodule',
    '--submodules',
    '--checkout',
    '--checkouts'
  ]);

  // an option that needs a value and has none, or an empty one
  const withoutValue = Array.from(allowedOptions).filter((option) => parsed.flags.has(option)
    || (parsed.options.has(option) && parseCsvOption(parsed.options.get(option)).length === 0));
  if (withoutValue.length > 0) {
    const folders = withoutValue.some((option) => /^--(checkout|submodule)/.test(option)) ? ` Available folders: ${addableFolderNames().join(', ') || '(none)'}.` : '';
    throw new UsageError(`Nothing is named after ${withoutValue.join(', ')}.${folders}`);
  }

  const unsupportedFlags = Array.from(parsed.flags).filter((flag) => !allowedFlags.has(flag));
  const unsupportedOptions = Array.from(parsed.options.keys()).filter((option) => !allowedOptions.has(option));

  if (unsupportedFlags.length === 0 && unsupportedOptions.length === 0) {
    return;
  }

  const unsupported = [...unsupportedFlags, ...unsupportedOptions].join(', ');
  throw new UsageError(`Unsupported zip option(s): ${unsupported}.`);
}

async function main() {
  // Parse arguments
  const args = process.argv.slice(2);
  const parsed = parseArgs(args);
  validateSelectorArgs(parsed);

  if (parsed.flags.has('--help')) {
    printUsage();
    return;
  }

  const includeStandard = parsed.flags.has('--standard');
  const selectedFolders = parseCsvOption(['--checkout', '--checkouts', '--submodule', '--submodules']
    .flatMap((option) => parsed.options.get(option) || []));
  const selectedPlugins = parseCsvOption([
    ...(parsed.options.get('--include') || [])
  ]);
  const selectedPluginCategories = parseCsvOption([
    ...(parsed.options.get('--include-category') || []),
    ...(parsed.options.get('--include-categories') || [])
  ]);
  const hasExplicitSelections = selectedFolders.length > 0 || selectedPlugins.length > 0 || selectedPluginCategories.length > 0;
  const selection = resolveSelection({
    includeStandard: includeStandard || !hasExplicitSelections,
    selectedFolders,
    selectedPlugins,
    selectedPluginCategories
  });
  const positional = parsed.positional;
  const local = parsed.flags.has('--local');
  if (local && positional[1]) {
    throw new UsageError('--local uses ../tracker-core, so a tracker-core version cannot be given.');
  }
  const requestedVersion = positional[0] || DEFAULT_TRACKER_VERSION;
  const baseVersion = local ? addLocalSuffix(requestedVersion) : requestedVersion;
  const packageNameMetadata = parseCsvOption(parsed.options.get('--name') || []);
  const includeTimestamp = parsed.flags.has('--timestamp');
  const VERSION = addPackageMetadata(baseVersion, packageNameMetadata, { includeTimestamp });
  const trackerCoreRequested = positional[1]; // Optional

  if (!positional[0]) {
    console.log(`✓ Using package version ${DEFAULT_TRACKER_VERSION}`);
  }
  if (VERSION !== baseVersion) {
    console.log(`✓ Using package filename version ${VERSION}`);
  }

  // A local package is made again only when a source file changed. Added folders are ignored by git, so
  // their changes are not seen: a package with a selection is always made again.
  const sourceFile = `dist/owlcms-tracker_${VERSION}.zip.source`;
  const sources = local ? localSources() : null;
  const source = hasExplicitSelections ? null : sources?.fingerprint;
  if (source && fs.existsSync(sourceFile.replace(/\.source$/, '')) && fs.existsSync(sourceFile)
    && fs.readFileSync(sourceFile, 'utf8') === source) {
    console.log(`✓ dist/owlcms-tracker_${VERSION}.zip is up to date`);
    return;
  }
  fs.rmSync(sourceFile, { force: true });

  console.log('📦 Building universal tracker package...\n');

  const trackerCoreVersion = local ? null : await runVersionChecks({
    requestedVersion: trackerCoreRequested,
    promptOnAuto: false,
    allowRelease: true,
    updatePackageJson: false,
    updatePackageLockFile: false
  });

  console.log(local ? '✓ Using ../tracker-core' : `✓ Using tracker-core@${trackerCoreVersion}`);
  if (local) {
    // shown by the tracker: a local package is not taken for the release
    process.env.TRACKER_VERSION_OVERRIDE = VERSION;
  }

  await buildAndPackage({
    distDir: 'dist/package',
    version: VERSION,
    trackerCoreVersion,
    localTrackerCore: local,
    sources,
    selection
  });

  if (source) {
    fs.writeFileSync(sourceFile, source);
  }
}

try {
  await main();
} catch (error) {
  if (error instanceof UsageError) {
    console.error(`❌ ${error.message}`);
    console.error('');
    printUsage();
    process.exit(1);
  }

  console.error('❌ Build failed:', error.message);
  process.exit(1);
}
