// Maintainer tooling only. Run from any directory; --check never writes files.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {APPEARANCE_FIELDS} from '../src/appearance-options.mjs';
import {loadBuiltinIndicators} from '../src/indicator-registry.mjs';
import {categories, categoryEnglish, categoryOf} from '../src/indicator-picker-model.mjs';
import {TOOL_GROUPS} from '../src/drawing-extras.mjs';
import {PROVIDERS, ASSET_NAMES} from '../src/market-providers/policy.mjs';
import {LAYOUT_PRESETS, paneCount} from '../src/layout-presets.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const section = (id,title) => '<a id="'+id+'"></a>\n\n## '+title+'\n';
const escapeCell = value => String(value).replaceAll('|','\\|').replaceAll('\n',' ');
function table(headers,rows) {
  return [headers,headers.map(()=>'---'),...rows].map(row=>'| '+row.map(escapeCell).join(' | ')+' |').join('\n');
}
export async function loadCatalog() {
  const [dialog,page,appearance,definitions] = await Promise.all([read('src/appearance-dialog.mjs'),read('src/page.html'),read('src/appearance.js'),loadBuiltinIndicators()]);
  const choices = dialog.match(/const optionNames=\{([^}]+)\}/)[1];
  const labels = new Map([...choices.matchAll(/(?:'([^']+)'|([\w]+)):'([^']+)'/g)].map(m=>[m[1]||m[2],m[3]]));
  const styles = APPEARANCE_FIELDS.symbol.style.map(id=>{
    if (!labels.has(id)) throw Error('Missing picker label: '+id);
    const [en,zh=en]=labels.get(id).split(' · ');
    return {id,en,zh};
  });
  const fields=page.match(/<fieldset id="style-preference">([\s\S]+?)<\/fieldset>/)[1];
  const defaults = new Map([...appearance.match(/const themes = \{([^}]+)\}/)[1].matchAll(/(\w+):\s*'(\w+)'/g)].map(m=>[m[1],m[2]]));
  const themes=[...fields.matchAll(/name="appearance" value="([^"]+)"[^>]*>.*?<span>([^<]+)<\/span>/g)].map(([,id,name])=>({id,name,scheme:defaults.get(id)}));
  if (!themes.length || themes.length!==defaults.size || themes.some(t=>!t.scheme)) throw Error('Theme controls and defaults disagree');
  const schemes=[...page.match(/<select id="theme-scheme">([^<]*(?:<option[^>]+>[^<]+<\/option>)+)<\/select>/)[1].matchAll(/value="([^"]+)"/g)].map(m=>m[1]);
  const indicators=definitions.map(({id,name,shortName,inputs,pane})=>({id,name,shortName,inputs,pane,category:categoryOf(definitions.find(def=>def.id===id))}));
  return {styles,indicators,tools:TOOL_GROUPS,providers:Object.values(PROVIDERS),themes,schemes,layouts:LAYOUT_PRESETS};
}

// A curated set of scenes. Chart styles, indicator IDs, scheme choices and layout IDs
// come from the same catalog as the reference tables. Text describes screenshot intent.
export function galleryTiles(c) {
  const tiles=[];
  const add=(id,titleEn,titleZh,anchor,scene,value)=>tiles.push({id,titleEn,titleZh,anchor,scene,...(value===undefined?{}:{value})});
  for (const s of c.styles) add('style-'+s.id,s.en,s.zh,'style-'+s.id,'style',s.id);
  for (const i of c.indicators.filter(i=>['SMA','EMA','BOLL','MACD','RSI','VOL'].includes(i.id)))
    add('indicator-'+i.id.toLowerCase(),i.shortName,i.name,'indicator-'+i.id.toLowerCase(),'indicator',i.id);
  for (const l of c.layouts.filter(l=>l.id==='4')) add('layout-'+l.id,'Four-pane workspace','四窗格工作区','layouts','layout',l.id);
  for (const l of c.layouts.filter(l=>l.id==='3-left')) add('layout-'+l.id,'One plus two panes','一大两小窗格','layouts','layout',l.id);
  for (const s of c.schemes.filter(s=>s!=='default')) add('theme-'+s,s+' mode',s==='light'?'浅色模式':'深色模式','themes','scheme',s);
  add('drawing-trend','Trend line','趋势线','drawings','drawing',c.tools.lines[0]);
  for(const [group,id,en] of [['fib','fibonacci','Fibonacci retracement'],['shapes','rectangle','Rectangle']]){
    const name=c.tools[group][0];add('drawing-'+id,en,name,'drawings','drawing',name);
  }
  add('perpetual','BTC perpetual (archived snapshot)','BTC 永续（归档快照）','gallery-scenes','perpetual');
  add('pine','Moving-average script (Lumen Script)','均线脚本（Lumen Script）','gallery-scenes','pine');
  add('wallet','Wallet markers (synthetic trades)','钱包标记（合成交易样本）','gallery-scenes','wallet');
  add('crypto','Crypto workspace (recorded bars)','加密工作区（录制行情）','gallery-scenes','crypto');
  add('dex','DEX pool (archived snapshot)','DEX 池（归档快照）','gallery-scenes','dex');
  for (const asset of ['forex','stock'].filter(asset=>c.providers.some(p=>p.assetClasses.includes(asset))))
    add('providers-'+asset,asset+' provider settings',ASSET_NAMES[asset]+'行情源设置','providers','provider',asset);
  add('mobile','Mobile chart','移动视图','gallery-scenes','mobile');
  add('alerts','Local alerts','本地提醒','gallery-scenes','alerts');
  add('paper','Paper trading ticket','模拟交易面板','gallery-scenes','paper');
  return tiles;
}

export function renderDoc(c,tiles,lang) {
  const pick=(en,zh)=>lang==='en'?en:zh;
  const blocks=['# '+pick('Chart types and features','图表类型与功能'),pick('[中文](chart-types.zh-CN.md)','[English](chart-types.md)'),
    pick('Generated from the chart registries. Picker names and serialized tool IDs retain their spelling in the application.','本页从注册表生成。选择器名称、工具 ID 和参数保留应用中的拼写。'),
    section('styles',pick('Price chart styles','主图样式')),
    table(['ID',pick('Picker label','选择器标签')],c.styles.map(s=>['<a id="style-'+s.id+'"></a>`'+s.id+'`',pick(s.en,s.zh)])),
    section('indicators',pick('Indicators','指标')),
    pick('Inputs show the registered default, followed by the permitted range and step where specified. VOL is a volume study.','输入列显示注册的默认值，及定义中提供的范围和步长。VOL 为成交量指标。')];
  for (const [i,category] of categories.entries()) {
    const rows=c.indicators.filter(d=>d.category===category).map(d=>[
      '<a id="indicator-'+d.id.toLowerCase()+'"></a>`'+d.id+'`',pick(d.shortName,d.name),d.pane,
      d.inputs.map(p=>p.key+' ('+p.type+') = '+p.default+(p.min===undefined?'':' ['+p.min+'…'+p.max+', '+pick('step ','步长 ')+p.step+']')).join('; ')||'—'
    ]);
    blocks.push('### '+pick(categoryEnglish[i],category),table(['ID',pick('Name','名称'),pick('Pane','窗格'),pick('Inputs','输入参数')],rows));
  }
  blocks.push(section('drawings',pick('Drawing tools','绘图工具')),
    table([pick('Rail group','工具组'),pick('Picker name / serialized ID','选择器名称 / 序列化 ID')],Object.entries(c.tools).flatMap(([group,tools])=>tools.map(tool=>[group,tool]))),
    section('providers',pick('Market data providers','行情源')),
    table(['ID',pick('Provider','供应商'),pick('Asset classes','资产类别'),pick('Intervals','周期')],c.providers.map(p=>[p.id,p.name,p.assetClasses.map(a=>pick(a,ASSET_NAMES[a])).join(', '),p.intervals.join(', ')])),
    section('themes',pick('Workspace themes','工作台主题')),
    table(['ID',pick('Picker label','界面名称'),pick('Default scheme','默认模式')],c.themes.map(t=>[t.id,t.name,t.scheme])),
    pick('Scheme choices','可选明暗模式')+' · '+c.schemes.join(', '),
    section('layouts',pick('Layout presets','布局预设')),
    table(['ID',pick('Rows × columns','行 × 列'),pick('Panes','窗格数')],c.layouts.map(l=>[l.id,l.rows+' × '+l.cols,paneCount(l)])),
    section('gallery-scenes',pick('Gallery capture index','画廊取景索引')),
    pick('Capture IDs describe scenes to record. The capture manifest lists successful images and reasons for skipped scenes.','以下 ID 描述待拍摄的场景。截图运行后的 manifest 记录实际图片及跳过原因。'),
    table(['ID',pick('Scene','场景')],tiles.map(t=>[t.id,pick(t.titleEn,t.titleZh)])));
  return blocks.join('\n\n')+'\n';
}

async function generate(check) {
  const c=await loadCatalog(), tiles=galleryTiles(c);
  const files=new Map([['docs/chart-types.md',renderDoc(c,tiles,'en')],['docs/chart-types.zh-CN.md',renderDoc(c,tiles,'zh')],['docs/gallery/tiles.json',JSON.stringify(tiles,null,2)+'\n']]);
  if (!check) await mkdir(new URL('docs/gallery/',root),{recursive:true});
  for (const [path,data] of files) {
    if (check) {
      if (await read(path)!==data) throw Error('Regenerate '+path+' with node scripts/gen-capabilities.mjs');
    } else await writeFile(new URL(path,root),data);
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await generate(process.argv.includes('--check'));
