// Audit the chart's authored, solid token pairs. Ratios are compared before rounding.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const css = [read('dist/design-tokens.css'), read('src/style.css')].join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const themeIds = [...read('src/page.html').matchAll(/name="appearance" value="([^"]+)"/g)].map(m => m[1]);
const pairs = [
  ['ink','panel',4.5,'body'], ['muted','raised',4.5,'control'], ['axis','panel',4.5,'axis'],
  ['up','panel',4.5,'positive text'], ['down','panel',4.5,'negative text'],
  ['price-label-ink','up',4.5,'price label'], ['price-label-ink','down',4.5,'price label'],
  ['accent','panel',3,'focus ring'], ['accent','raised',3,'focus ring'],
  ['line-strong','raised',3,'control boundary'], ['line-strong','panel',3,'control boundary'],
  ...['up','down','study-1','study-2','study-3','study-4','study-5'].map(k => [k,'panel',3,'chart mark'])
];

function palette(attributes) {
  const declarations = new Map();
  for (const [,selector,body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const rule = selector.trim();
    if (rule !== ':root' && !/^body(?:\[data-(?:theme|scheme|colors)="[^"]+"\])+$/.test(rule)) continue;
    const conditions = [...rule.matchAll(/\[data-(\w+)="([^"]+)"\]/g)];
    if (!conditions.every(([,k,v]) => attributes[k] === v)) continue;
    // Body declarations override inherited root values, then specificity and source order apply.
    const rank = conditions.length;
    for (const [,name,value] of body.matchAll(/--([\w-]+)\s*:\s*([^;}]+)/g)) {
      if ((declarations.get(name)?.rank ?? -1) <= rank) declarations.set(name, {rank,value:value.trim()});
    }
  }
  function resolve(name, seen = new Set()) {
    if (seen.has(name)) throw Error('Token cycle: ' + name);
    seen.add(name);
    const value = declarations.get(name)?.value;
    const alias = /^var\(--([\w-]+)\)$/.exec(value);
    if (alias) return resolve(alias[1], seen);
    if (!/^#(?:[\da-f]{6}|[\da-f]{8})$/i.test(value)) throw Error('Unsupported token ' + name + ' = ' + value);
    return value.toLowerCase();
  }
  return resolve;
}

const channels = hex => hex.slice(1).match(/../g).map(x => parseInt(x,16));
const color = rgb => '#' + rgb.map(n => n.toString(16).padStart(2,'0')).join('');
function luminance(rgb) {
  const linear = rgb.map(x => x / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return linear[0]*.2126 + linear[1]*.7152 + linear[2]*.0722;
}
export function contrast(fg,bg) {
  const background = channels(bg), [r,g,b,a=255] = channels(fg);
  if (background.length !== 3) throw Error('Expected opaque background: ' + bg);
  const front = luminance([r,g,b].map((v,i) => (v*a + background[i]*(255-a))/255));
  const back = luminance(background);
  return (Math.max(front,back)+.05)/(Math.min(front,back)+.05);
}
function suggest(fg,bg,target) {
  const [r,g,b,a=255] = channels(fg);
  // Preserve hue. For translucent boundaries, first try increasing only opacity.
  for (let alpha=a+1; alpha<=255; alpha++) {
    const candidate=color([r,g,b,alpha]);
    if (contrast(candidate,bg)>=target) return candidate;
  }
  for (let step=1; step<=255; step++) {
    for (const end of [0,255]) {
      const candidate=color([r,g,b].map(v=>Math.round(v+(end-v)*step/255)));
      if (contrast(candidate,bg)>=target) return candidate;
    }
  }
  throw Error('Unreachable contrast target');
}
export function contrastReport() {
  const rows=[];
  for (const theme of themeIds) for (const scheme of ['light','dark']) for (const colors of ['default','accessible']) {
    const get=palette({theme,scheme,colors});
    for (const [ink,surface,target,use] of pairs) {
      const fg=get(ink),bg=get(surface),ratio=contrast(fg,bg),pass=ratio>=target;
      const fix=pass?null:suggest(fg,bg,target);
      rows.push({theme,scheme,colors,use,ink,surface,fg,bg,target,ratio,pass,fix,fixedRatio:fix?contrast(fix,bg):null});
    }
  }
  return rows;
}
function markdown(rows) {
  const lines=['# Lumen token contrast','', 'Text ≥ 4.5, essential graphics and focus ≥ 3. RGB is composited before linearization. Candidate foregrounds use the first passing step toward white or black, or increased opacity. Check each proposal against other uses before applying it. Decorative separators do not require 3:1.',''];
  for (const theme of themeIds) for (const scheme of ['light','dark']) {
    lines.push('## '+theme+' / '+scheme,'','| Palette | Use | Foreground / surface | Ratio | Target | Result | Suggested foreground (ratio) |','|---|---|---|---:|---:|---|---|');
    for(const r of rows.filter(r=>r.theme===theme && r.scheme===scheme)) lines.push('| '+[r.colors,r.use,r.ink+' '+r.fg+' / '+r.surface+' '+r.bg,r.ratio.toFixed(3),r.target,r.pass?'pass':'fail',r.fix?r.fix+' ('+r.fixedRatio.toFixed(3)+')':'—'].join(' | ')+' |');
    lines.push('');
  }
  return lines.join('\n');
}
export function contrastTable(zh=false) {
  const groups=new Map();
  for(const row of contrastReport()) {
    const key=[row.ink,row.surface,row.fg,row.bg,row.target].join(' ');
    if(!groups.has(key)) groups.set(key,{row,modes:[]});
    groups.get(key).modes.push([row.theme,row.scheme,row.colors].join('/'));
  }
  const lines=[zh?'| 前景 / 背景 | 色值 | 风格 / 模式 / 配色 | 要求 | 实测 |':'| Foreground / surface | Colors | Theme / scheme / palette | Required | Measured |','|---|---|---|---:|---:|'];
  for(const {row:r,modes} of groups.values()) {
    const variants=modes.length===themeIds.length*4?(zh?'全部':'all'):modes.join(', ');
    lines.push('| '+[r.ink+' / '+r.surface,r.fg+' / '+r.bg,variants,r.target,r.ratio.toFixed(3)].join(' | ')+' |');
  }
  return lines.join('\n');
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const rows=contrastReport();
  console.log(process.argv.includes('--table')?contrastTable(process.argv.includes('--zh')):process.argv.includes('--json')?JSON.stringify(rows,null,2):markdown(rows));
}
