import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {summarize,render} from '../scripts/gen-perf-chart.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),dir=join(root,'docs/perf');
test('each localized README uses the optimized gallery, working anchors and existing images',async()=>{
 const load=file=>readFile(join(root,file));
 const tiles=JSON.parse(await load('docs/gallery/tiles.json'));
 const manifest=JSON.parse(await load('docs/gallery/manifest.json'));
 assert.deepEqual(manifest.tiles.map(tile=>tile.id),tiles.map(tile=>tile.id));
 for(const [lang,suffix] of [['en',''],['zh','.zh-CN']]){
  const page=String(await load(`README${suffix}.md`));
  const catalog=`docs/chart-types${suffix}.md`,anchors=String(await load(catalog));
  const images=[...page.matchAll(/!\[[^\]]*\]\(([^)]+)\)|<(?:img|source)\b[^>]*?\s(?:src|srcset)="([^"]+)"/g)].map(match=>match[1]??match[2]);
  const gallery=images.filter(path=>path.startsWith('docs/gallery/'));
  assert.deepEqual(gallery,manifest.tiles.map(tile=>tile.variants[lang].file));
  for(const required of [`docs/demo/hero.${lang}.gif`,'docs/perf/perf-comparison.dark.svg','docs/perf/perf-comparison.light.svg'])assert.ok(images.includes(required),required);
  for(const img of images)assert.ok((await load(img)).length,img);
  for(const [index,tile] of tiles.entries()){
   const variant=manifest.tiles[index].variants[lang];
   assert.equal(variant.file,`docs/gallery/gallery-${tile.id}.${lang}.png`);
   assert.ok(page.includes(`href="${catalog}#${tile.anchor}"><img src="${variant.file}"`),tile.id);
   assert.ok(anchors.includes(`id="${tile.anchor}"`),tile.anchor);
   const png=await load(variant.file);
   assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[480,300]);
   assert.deepEqual([variant.width,variant.height,variant.bytes],[480,300,png.length]);
  }
 }
});

test('archived cells reproduce every plotted label and both parseable SVGs',async()=>{
 const rows=(await readFile(join(dir,'rc48-desktop-cvm.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
 const saved=JSON.parse(await readFile(join(dir,'rc48-summary.json'),'utf8'));
 assert.deepEqual(summarize(rows),saved);
 assert.throws(()=>summarize(rows.slice(1)));assert.throws(()=>summarize([...rows.slice(0,-1),rows[0]]));
 for(const theme of ['light','dark']){
  const path=join(dir,'perf-comparison.'+theme+'.svg'),xml=await readFile(path,'utf8');
  assert.equal(render(saved,theme==='dark'),xml);
  const labels=JSON.parse(execFileSync('python3',['-c',[
   'import json, sys, xml.etree.ElementTree as ET','root=ET.parse(sys.argv[1]).getroot()',
   'assert root.tag == "{http://www.w3.org/2000/svg}svg"',
   'print(json.dumps([[n.get("data-engine"), int(n.get("data-count")), n.get("data-metric"), n.text] for n in root.iter() if n.get("data-metric")]))'
  ].join('\n'),path],{encoding:'utf8'}));
  const expected=[];
  for(const c of saved.cells){
   const reps=rows.filter(r=>r.engine===c.engine&&r.case.count===c.count);
   const med=values=>values.sort((a,b)=>a-b)[1];
   const metrics={coldPaintMs:med(reps.map(r=>r.coldPaintMs)),panZoomP95Ms:med(reps.map(r=>{
    const steps=r.panTotalMs.concat(r.zoomTotalMs).sort((a,b)=>a-b);
    return steps[Math.round((steps.length-1)*.95)];
   }))};
   if(c.count===1000000)metrics.heapMB=med(reps.map(r=>r.heapDeltaBytes))/1e6;
   if(c.count===10000)metrics.firstMountGzipBytes=med(reps.map(r=>r.loadedAtPaint));
   for(const [key,value] of Object.entries(metrics))expected.push([c.engine,c.count,key,value.toFixed(key==='panZoomP95Ms'?2:0)]);
  }
  assert.deepEqual(labels.sort(),expected.sort());
  assert.doesNotMatch(xml,new RegExp(String.fromCharCode(105,103,110,105,120)+'|/(Users|home)/|[A-Z]:\\\\Users','i'));
  assert.match(xml,/>TradingView Lightweight Charts 5\.3\.0<\/text>/);
  assert.match(xml,/separate Advanced Charts test/);
 }
});

test('npm pack excludes performance, gallery and video assets including future screenshots',async()=>{
 const tmp=await mkdtemp(join(tmpdir(),'lumen-media-pack-'));
 const pack=cwd=>JSON.parse(execFileSync('npm',['pack','--offline','--ignore-scripts','--dry-run','--json','--cache',join(tmp,'cache')],{cwd,encoding:'utf8'}))[0].files.map(f=>f.path);
 const excluded=/^(?:docs\/(?:gallery|perf|demo|demo-video)|tools\/(?:gallery-src|demo-video-raw))\//;
 try{
  const files=pack(root);assert.ok(files.includes('docs/hero.png'));assert.ok(!files.some(f=>excluded.test(f)));
  // Exercise future binary paths with the real publication allowlist, without
  // creating placeholder pictures in the repository.
  const pkg=join(tmp,'probe');await mkdir(pkg);await writeFile(join(pkg,'package.json'),await readFile(join(root,'package.json')));
  for(const file of ['docs/gallery/gallery-probe.en.png','docs/perf/perf-comparison.light.svg','docs/demo/hero.en.gif','docs/demo/mobile.zh.mp4','tools/demo-video-raw/hero.en.webm','tools/gallery-src/probe.png','docs/probe.md']){
   const path=join(pkg,file);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,'probe');
  }
  const probe=pack(pkg);assert.ok(probe.includes('docs/probe.md'));assert.ok(!probe.some(f=>excluded.test(f)));
 }finally{await rm(tmp,{recursive:true,force:true});}
});
