import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {contrast, contrastReport, contrastTable} from '../tools/contrast-report.mjs';
import {html as workspace} from '../dist/direct-assets.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

test('registered theme pairs meet their unrounded thresholds in every mode', () => {
  const rows = contrastReport();
  assert.equal(contrast('#ffffff', '#000000'), 21);
  assert.equal(new Set(rows.map(r => [r.theme,r.scheme,r.colors].join('/'))).size, 12);
  for (const row of rows) assert.ok(row.ratio >= row.target, JSON.stringify(row));
  const borders = rows.filter(r => r.ink === 'line-strong');
  assert.equal(borders.length, 24);
  assert.match(read('dist/design-tokens.css'), /--line:#ffffff12;/);
  assert.match(read('src/style.css'), /#drawing-selection select\s*\{[^}]*border:[^;]*var\(--line-strong/);
  assert.match(read('src/style.css'), /\.tool-actions\s*\{[^}]*border-top:[^;]*var\(--line\)/);
});
test('both published contrast tables match the report', () => {
  for (const [file,zh] of [['docs/accessibility.md',false],['docs/accessibility.zh-CN.md',true]]) {
    assert.ok(read(file).includes(contrastTable(zh)), file);
  }
});

// The chart shell has no JavaScript interpolation. Keep hidden descendants and
// SVG path data out of text alternatives. Dynamic controls are checked in Chromium.
function checkTemplate(html) {
  const stack = [], controls = [];
  const voids = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
  for (const [token] of html.matchAll(/<!--[\s\S]*?-->|<(?:[^>"']|"[^"]*"|'[^']*')+>|[^<]+/g)) {
    if (token.startsWith('<!')) continue;
    if (token.startsWith('</')) {
      const tag = token.slice(2,-1).trim().toLowerCase();
      const i = stack.findLastIndex(el => el.tag === tag);
      if (i >= 0) stack.length = i;
      continue;
    }
    if (!token.startsWith('<')) {
      if (!stack.at(-1)?.hidden) for (const el of stack) if (el.control) el.text += token;
      continue;
    }
    const tag = /^<([\w-]+)/.exec(token)?.[1]?.toLowerCase();
    if (!tag) continue;
    const attrs = Object.fromEntries([...token.matchAll(/\s([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)]
      .map(([,key,a,b,c]) => [key.toLowerCase(),a??b??c??'']));
    const control = tag==='button' || attrs.role==='button';
    const el = {tag,attrs,control,text:'',hidden:stack.at(-1)?.hidden || attrs['aria-hidden']==='true' || 'hidden' in attrs || tag==='svg'};
    if (control) controls.push(el);
    if ('aria-expanded' in attrs || 'aria-pressed' in attrs) assert.ok(tag==='button' || attrs.role, token);
    if (!voids.has(tag) && !token.endsWith('/>')) stack.push(el);
    // Hidden buttons also need a name when revealed. Evaluate their own content.
    if (control) el.hidden=false;
  }
  assert.ok(controls.length>30);
  for (const {attrs,text} of controls) assert.ok([attrs['aria-label'],attrs.title,text].some(v=>v?.trim()),JSON.stringify(attrs));
}
test('source and bundled workspace buttons have names and state-bearing controls have roles', () => {
  checkTemplate(read('src/page.html'));
  checkTemplate(workspace);
});

test('every CSS motion declaration has a reviewed reduced-motion override', () => {
  // Only these selectors animate. The editor already disables animation in
  // reduce mode. Chart effects and the external backtest panel own separate roots.
  const allowed = new Map([
    ['effects.mjs',new Set(['[data-motion=on] .indicator-modal,[data-motion=on] .menu-card,[data-motion=on] #research-panel','[data-motion=on] #research-panel'])],
    ['backtest-panel.mjs',new Set(['.lumen-backtest-host:has(>.lumen-backtest-chart[data-lumen-animations=on])>.lumen-backtest-panel'])]
  ]);
  for (const file of readdirSync(new URL('src/',root),{recursive:true}).filter(f=>/\.(css|js|mjs)$/.test(f))) {
    const source=read('src/'+file);
    for (const [,selector,body] of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const [,value] of body.matchAll(/(?:^|;)\s*(?:animation|transition)(?:-(?:name|duration|delay|property))?\s*:\s*([^;}]+)/g)) {
        if (/^(?:none|0s)(?:!important)?$/.test(value.trim())) continue;
        // A template interpolation can immediately precede the first CSS rule.
        const cssSelector=selector.trim().split('`').at(-1);
        assert.ok(allowed.get(file)?.has(cssSelector),file+' '+cssSelector+' '+value);
      }
    }
  }
  assert.match(read('src/effects.mjs'),/@media\(prefers-reduced-motion:reduce\)\{\[data-motion\] \*\{animation-duration:0s!important;transition-duration:0s!important/);
  assert.match(read('src/backtest-panel.mjs'),/@media\(prefers-reduced-motion:reduce\)\{\.lumen-backtest-panel\{transition:none!important/);
});
