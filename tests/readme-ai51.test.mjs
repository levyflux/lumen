import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {commandSchemas} from '../src/agent-commands.mjs';
import {loadBuiltinIndicators} from '../src/indicator-registry.mjs';
import {firstChartBytes} from '../tools/first-chart-bytes.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const pkg = JSON.parse(await read('package.json'));
const pages = await Promise.all(['README.md', 'README.zh-CN.md'].map(read));
const commands = Object.keys(commandSchemas).sort();
const workflow = 'https://github.com/levyflux/lumen/actions/workflows/check.yml';
const exampleNames = page => [...page.matchAll(/(?:["']cmd["']|\bcmd)\s*:\s*(["'])([^"']+)\1/g)].map(m => m[2]);

test('both landing pages have corresponding sections and examples for building and controlling charts', () => {
  const sections = pages.map(page => page.match(/^## .+/gm));
  assert.equal(sections[0].length, sections[1].length);
  assert.match(pages[0], /^## AI tool integration & controlling charts with AI$/m);
  assert.match(pages[1], /^## AI 工具接入与用 AI 操作图表$/m);
  assert.match(pages[0], /^### Build prompt for Cursor, Codex or Claude Code$/m);
  assert.match(pages[1], /^### 给 Cursor、Codex 或 Claude Code 的构建提示词$/m);
  assert.deepEqual(exampleNames(pages[0]), exampleNames(pages[1]));
});

for (const [index, page] of pages.entries()) {
  const lang = ['en', 'zh'][index];
  test(lang + ' examples and command table match the runtime schemas', () => {
    const examples = exampleNames(page);
    assert.ok(examples.length > 0);
    for (const cmd of examples) assert.ok(Object.hasOwn(commandSchemas, cmd), cmd);
    const rows = [...page.matchAll(/^\| `([\w.]+)` \|/gm)].map(m => m[1]);
    assert.deepEqual(rows.sort(), commands);
    for (const match of page.matchAll(/\bnpm run ([\w:-]+)/g)) {
      assert.ok(Object.hasOwn(pkg.scripts, match[1]), match[1]);
    }
  });

  test(lang + ' hero badges and local artwork resolve', async () => {
    assert.ok(page.includes('[![CI][ci-badge]][ci-run]'));
    assert.ok(page.includes('[ci-badge]: ' + workflow + '/badge.svg'));
    assert.ok(page.includes('[ci-run]: ' + workflow));
    const markup = page.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
    const files = [...markup.matchAll(/!\[[^\]]*\]\(([^)]+)\)|\b(?:src|srcset)="([^"]+)"/g)]
      .map(m => m[1] ?? m[2]);
    for (const file of files) assert.ok((await readFile(new URL(file, root))).length, file);
    for (const name of ['license', 'version', 'size', 'indicators', 'server']) {
      assert.ok(files.includes('docs/badges/' + name + '.svg'), name);
    }
    assert.ok(files.includes('docs/demo/hero.' + lang + '.gif'));
  });
}

test('size and indicator badges match the build graph and built-in registry', async () => {
  const count = new Set((await loadBuiltinIndicators()).map(def => def.id)).size;
  const {beforePaint} = await firstChartBytes();
  assert.ok((await read('docs/badges/indicators.svg')).includes('<title>indicators ' + count + '</title>'));
  assert.ok((await read('docs/badges/size.svg')).includes(
    '<title>first mount ≈ ' + (beforePaint.gzipBytes / 1000).toFixed(1) + ' KB gzip</title>'
  ));
});
