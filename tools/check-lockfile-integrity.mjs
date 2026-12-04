import { readFile } from 'node:fs/promises';
import { isRecord, isString } from 'effect/Predicate';

const LOCKFILES = [
  'package-lock.json',
  'site/package-lock.json',
  'site/vendor/yaml-frontmatter/package-lock.json',
  'workers/api/package-lock.json',
];

const failures = [];
const exactVersion = /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/u;

function checkPins(entries, manifestPath, direct, section) {
  for (const [name, spec] of Object.entries(entries)) {
    const location = `${section}.${name}`;
    if (section.startsWith('overrides') && isRecord(spec)) {
      checkPins(spec, manifestPath, direct, location);
      continue;
    }
    if (!isString(spec)) {
      failures.push(`${manifestPath}: ${location} requires a version string`);
      continue;
    }
    if (
      section.startsWith('overrides') &&
      spec.startsWith('$') &&
      Object.hasOwn(direct, spec.slice(1))
    ) {
      continue;
    }
    if (
      manifestPath === 'site/package.json' &&
      name === 'gray-matter' &&
      spec === 'file:vendor/yaml-frontmatter'
    ) {
      continue;
    }
    const version = spec.startsWith('npm:') ? spec.slice(spec.lastIndexOf('@') + 1) : spec;
    if (!exactVersion.test(version)) {
      failures.push(`${manifestPath}: ${location} requires an exact version`);
    }
  }
}

for (const path of LOCKFILES) {
  const document = JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
  const manifestPath = path.replace('package-lock.json', 'package.json');
  const manifest = JSON.parse(
    await readFile(new URL(`../${manifestPath}`, import.meta.url), 'utf8')
  );
  if (path === 'site/package-lock.json') {
    const adapterPath = 'vendor/yaml-frontmatter';
    if (
      !document.packages[adapterPath] ||
      document.packages['node_modules/gray-matter']?.resolved !== adapterPath
    ) {
      failures.push('site docs must resolve the reviewed YAML frontmatter adapter');
    }
  }
  for (const [location, entry] of Object.entries(document.packages ?? {})) {
    if (
      (entry.name === 'gray-matter' ||
        location.endsWith('/node_modules/gray-matter') ||
        location === 'node_modules/gray-matter') &&
      entry.resolved?.startsWith('https://registry.npmjs.org/')
    ) {
      failures.push(`${path}: registry gray-matter parser installed at ${location}`);
    }
  }
  const scriptPolicy = manifest.allowScripts ?? {};
  const direct = {
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.optionalDependencies,
    ...manifest.peerDependencies,
  };
  for (const section of [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
  ]) {
    checkPins(manifest[section] ?? {}, manifestPath, direct, section);
  }
  checkPins(manifest.overrides ?? {}, manifestPath, direct, 'overrides');
  for (const [packagePath, entry] of Object.entries(document.packages ?? {})) {
    if (packagePath.length === 0 || entry.link === true || entry.inBundle === true) continue;
    if (path === 'site/package-lock.json' && packagePath === 'vendor/yaml-frontmatter') {
      const adapter = JSON.parse(
        await readFile(
          new URL('../site/vendor/yaml-frontmatter/package.json', import.meta.url),
          'utf8'
        )
      );
      if (
        document.packages['node_modules/gray-matter']?.link !== true ||
        document.packages['node_modules/gray-matter'].resolved !== packagePath ||
        manifest.dependencies['gray-matter'] !== `file:${packagePath}` ||
        entry.name !== adapter.name ||
        entry.version !== adapter.version ||
        JSON.stringify(entry.dependencies) !== JSON.stringify(adapter.dependencies) ||
        Object.keys(adapter.scripts ?? {}).length > 0
      ) {
        failures.push(`${path}: invalid tracked YAML frontmatter adapter`);
      }
      continue;
    }
    if (entry.resolved === undefined || entry.integrity === undefined) {
      failures.push(`${path}: ${packagePath} lacks resolved registry integrity`);
      continue;
    }
    if (!entry.resolved.startsWith('https://registry.npmjs.org/')) {
      failures.push(`${path}: ${packagePath} resolves outside registry.npmjs.org`);
    }
    if (entry.hasInstallScript === true) {
      const marker = 'node_modules/';
      const packageName = packagePath.slice(packagePath.lastIndexOf(marker) + marker.length);
      const policyKey = `${packageName}@${entry.version}`;
      if (!Object.hasOwn(scriptPolicy, policyKey)) {
        failures.push(`${manifestPath}: ${policyKey} lacks an explicit install-script decision`);
      }
    }
  }
  for (const policyKey of Object.keys(scriptPolicy)) {
    if (
      policyKey.lastIndexOf('@') < 1 ||
      !exactVersion.test(policyKey.slice(policyKey.lastIndexOf('@') + 1))
    ) {
      failures.push(`${manifestPath}: ${policyKey} is not version-qualified`);
    }
  }
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`[lockfiles] verified ${LOCKFILES.length} integrity-pinned lockfiles\n`);
}
