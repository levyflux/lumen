import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const pkg = JSON.parse(read('package.json'));

// The public declarations use named declarations, explicit re-exports and
// type-only star exports. Fail on new value-export syntax until it is covered.
function declaredValues(path) {
  const names = [];
  for (const line of read(path).split('\n').filter(line => line.startsWith('export '))) {
    const declaration = /^export (?:declare )?(?:function|class|const) (\w+)/.exec(line);
    if (declaration) names.push(declaration[1]);
    else if (line.startsWith('export default ')) names.push('default');
    else if (line.startsWith('export {')) {
      for (const item of line.slice(8, line.indexOf('}')).split(',').map(s => s.trim()).filter(Boolean))
        names.push(item.split(/\s+as\s+/).at(-1));
    } else assert.match(line, /^export (?:interface|type)\s/, path + ': ' + line);
  }
  return names.sort();
}

test('public ESM entry names match their value declarations', async () => {
  for (const [subpath, entry] of Object.entries(pkg.exports)) {
    if (subpath === './package.json') continue;
    assert.ok(entry.types, subpath);
    const specifier = subpath === '.' ? pkg.name : pkg.name + subpath.slice(1);
    if (subpath === './index.html') {
      assert.equal(import.meta.resolve(specifier), new URL('dist/index.html', root).href);
      assert.deepEqual(declaredValues(entry.types), []);
    } else {
      assert.deepEqual(Object.keys(await import(specifier)).sort(), declaredValues(entry.types), specifier);
    }
  }
  const {identiconData} = await import('lumen-ohlcv/direct');
  const icon = identiconData('example');
  assert.equal(icon.stops.length, 3);
  assert.equal(icon.foreground, icon.stops[0]);
  assert.equal(icon.background, icon.stops[2]);
});

test('package metadata is readable through the exports map', () => {
  assert.equal(pkg.exports['./package.json'], './package.json');
  const require = createRequire(import.meta.url);
  assert.equal(require('lumen-ohlcv/package.json').version, pkg.version);
});

test('npm package contains every current runtime chunk and excludes stale modules and maps', () => {
  const cache = mkdtempSync(join(tmpdir(), 'lumen-pack-'));
  try {
    const args = ['pack', '--dry-run', '--ignore-scripts', '--offline', '--json', '--cache', cache];
    const npm = process.env.npm_execpath;
    const [report] = JSON.parse(execFileSync(npm ? process.execPath : 'npm', npm ? [npm, ...args] : args, {
      cwd: fileURLToPath(root), encoding: 'utf8'
    }));
    const paths = new Set(report.files.map(file => file.path));
    const manifest = JSON.parse(read('dist/.build/generated-build-files.json'));
    const runtime = path => /^dist\/direct(?:[-.].*)?\.mjs$/.test(path);
    assert.deepEqual([...paths].filter(runtime).sort(), manifest.filter(runtime).sort());
    assert.ok(![...paths].some(path => path.endsWith('.map')));
    assert.ok(![...paths].some(path => path.startsWith('dist/.build/')));
    for (const entry of Object.values(pkg.exports)) {
      for (const target of typeof entry === 'string' ? [entry] : Object.values(entry)) assert.ok(paths.has(target.slice(2)), target);
    }
    for (const path of ['LICENSE', 'THIRD_PARTY_NOTICES.txt', 'README.zh-CN.md', 'SECURITY.md', 'docs/getting-started.md', 'docs/hero.png'])
      assert.ok(paths.has(path), path);
    assert.equal(report.version, pkg.version);
  } finally {
    rmSync(cache, {recursive: true, force: true});
  }
});

test('both landing pages use the current local version and license badges', () => {
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  for (const badge of ['version', 'license']) {
    const path = 'docs/badges/' + badge + '.svg';
    assert.ok(read(path).includes('<title>' + badge + ' ' + pkg[badge] + '</title>'));
    for (const page of ['README.md', 'README.zh-CN.md']) assert.ok(read(page).includes('](' + path + ')'), page);
  }
  assert.ok(read('CHANGELOG.md').includes('\n## ' + pkg.version + '\n'));
});
