import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const documents = [
  ...readdirSync(root).filter(name => /^README.*\.md$/.test(name)),
  'CONTRIBUTING.md',
  ...readdirSync(resolve(root, 'docs')).filter(name => name.endsWith('.md')).map(name => 'docs/' + name)
];

test('documentation links, images and repository paths resolve in a source checkout', () => {
  const missing = [];
  for (const name of documents) {
    const file = resolve(root, name);
    let fenced = false;
    for (const [index, line] of readFileSync(file, 'utf8').split('\n').entries()) {
      if (/^\s*(?:```|~~~)/.test(line)) { fenced = !fenced; continue; }
      if (fenced) continue;
      function check(base, href) {
        if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(href)) return;
        const path = resolve(base, decodeURIComponent(href.split(/[?#]/)[0]));
        const local = relative(root, path);
        if (local === 'dist' || local.startsWith('dist' + sep)) return;
        if (!existsSync(path)) missing.push(name + ':' + (index + 1) + ' ' + href);
      }
      for (const m of line.matchAll(/\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+["'][^"']*["'])?\s*\)/g)) check(dirname(file), m[1] ?? m[2]);
      for (const m of line.matchAll(/srcset=["']([^"']+)["']/g)) {
        for (const candidate of m[1].split(',')) check(dirname(file), candidate.trim().split(/\s+/)[0]);
      }
      for (const m of line.matchAll(/(?:src|href)=["']([^"']+)["']/g)) check(dirname(file), m[1]);
      for (const m of line.matchAll(/`((?:tools|dist|docs)\/[^\s`]+|(?:tools|dist|docs)\/)`/g)) {
        // Inline examples can name local capture outputs. Actual links and images still have to resolve.
        if (!/^docs\/dev\d+[\w-]*\.png$/.test(m[1])) check(root, m[1]);
      }
    }
  }
  assert.deepEqual(missing, []);
});
