import { engines } from './order.mjs';
import { readFile, writeFile } from 'node:fs/promises';

const source=process.argv[2]??new URL('./raw.json',import.meta.url);
const target=process.argv[3]??new URL('./summary.json',import.meta.url);
const raw=JSON.parse(await readFile(source));
const distribution=values=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const middle=Math.floor(sorted.length/2);
  return {
    n:sorted.length, min:sorted[0],
    median:sorted.length%2 ? sorted[middle] : (sorted[middle-1]+sorted[middle])/2,
    p95:sorted[Math.ceil(.95*sorted.length)-1], max:sorted.at(-1),
  };
};
function frames(samples,phase){
  const items=samples.flatMap(sample=>sample[phase].frames);
  return { ...distribution(items), under16_7Ms:items.filter(v=>v<16.7-1e-9).length, boundary16_7Ms:items.filter(v=>Math.abs(v-16.7)<=1e-9).length, over25Ms:items.filter(v=>v>25).length, over50Ms:items.filter(v=>v>50).length };
}
function cpu(samples,phase){
  return Object.fromEntries(['rendererTaskMs','rendererMainSingleCorePct','scriptMs','layoutMs','rendererProcessMs','rendererProcessSingleCorePct','gpuProcessMs','processIdChanges'].map(key=>[key,distribution(samples.map(s=>s[phase].cpu[key]))]));
}
const grouped=[];
for(const count of [10000,100000])for(const engine of engines){
  const selected=raw.samples.filter(s=>s.count===count&&s.engine===engine);
  const samples=selected.filter(s=>s.status==='ok');
  grouped.push({
    count, engine, total:selected.length, successful:samples.length,
    failures:selected.filter(s=>s.status!=='ok').map(s=>({round:s.round,failure:s.failure,errors:s.errors})),
    ...(samples.length?{
      firstPaintMs:distribution(samples.map(s=>s.first.ms)),
      plotWidths:[...new Set(samples.map(s=>s.first.plotWidth))],
      retainedJsMiB:distribution(samples.map(s=>s.retainedHeap.usedSize/2**20)),
      incrementalRetainedJsMiB:distribution(samples.map(s=>(s.retainedHeap.usedSize-s.baselineHeap.usedSize)/2**20)),
      interactionFrameMs:frames(samples,'interaction'),
      interactionWallMs:distribution(samples.map(s=>s.interaction.wallMs)),
      interactionCpuMs:cpu(samples,'interaction'),
      interactionRanges:samples.map(s=>({round:s.round, initial:s.first.range, drag:s.interaction.dragged,
        zoomedIn:s.interaction.zoomedIn, final:s.interaction.range})),
      feedFrameMs:frames(samples,'feed'),
      feedRenderLagMs:distribution(samples.map(s=>s.feed.settleMs)),
      feedDelivered:distribution(samples.map(s=>s.feed.delivered)),
      feedReceivedWithinWindow:distribution(samples.map(s=>s.feed.receivedWithinWindow)),
      feedObservedQuoteValues:distribution(samples.map(s=>s.feed.observedQuoteValues)),
      feedSourceScheduleMs:distribution(samples.map(s=>s.feed.sourceMs)),
      feedTimesMs:distribution(samples.map(s=>s.feed.feedMs)),
      feedCpuMs:cpu(samples,'feed'),
    }:{}),
  });
}
const gzip={};
for(const engine of engines){
  const samples=raw.samples.filter(s=>s.engine===engine&&s.status==='ok');
  const paths=[...new Set(samples.flatMap(s=>s.requests)
    .filter(r=>r.status===200&&r.path!=='/browser.mjs'&&r.path!=='/feed-worker.mjs'&&Object.hasOwn(raw.assets,r.path))
    .map(r=>r.path))].sort();
  const productPaths=paths.filter(path=>!path.endsWith('-adapter.mjs'));
  const size=routes=>routes.reduce((total,path)=>total+raw.assets[path].gzipBytes,0);
  gzip[engine]={paths,bytes:size(paths),productPaths,productBytes:size(productPaths)};
}
const summary={environment:raw.environment,protocol:raw.protocol,gzip,grouped};
await writeFile(target,JSON.stringify(summary,null,2)+'\n');

const label=engine=>({lumen:'Lumen 0.5.1 iframe',direct:'Lumen 直挂',lwc:'Lightweight Charts'}[engine]);
const number=(value,places=1)=>Number.isFinite(value)?value.toFixed(places):'—';
const mp=(distribution,places=1)=>distribution
  ?number(distribution.median,places)+' / '+number(distribution.p95,places):'—';
const kb=bytes=>number(bytes/1024,2)+' KiB';
const extent=d=>d?number(d.min)+'–'+number(d.max):'—';
const variation=grouped.map(g=>`| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${extent(g.firstPaintMs)} | ${extent(g.feedRenderLagMs)} | ${g.feedFrameMs?.over50Ms??0}/${g.feedFrameMs?.n??0} |`).join('\n');
const dataRows=grouped.map(g=>`| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${g.successful}/${g.total} | ${mp(g.firstPaintMs)} | ${mp(g.incrementalRetainedJsMiB,2)} | ${mp(g.interactionFrameMs,3)} | ${g.interactionFrameMs?.under16_7Ms??0}/${g.interactionFrameMs?.n??0} | ${mp(g.interactionWallMs)} |`).join('\n');
const streamRows=grouped.map(g=>`| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${mp(g.feedFrameMs,3)} | ${g.feedFrameMs?.under16_7Ms??0}/${g.feedFrameMs?.n??0} | ${mp(g.feedCpuMs?.rendererMainSingleCorePct)} | ${mp(g.feedCpuMs?.rendererProcessSingleCorePct)} | ${mp(g.feedRenderLagMs)} | ${mp(g.feedObservedQuoteValues)} |`).join('\n');
const interactionRows=grouped.map(g=>{
  const counts=stage=>[...new Set(g.interactionRanges?.map(row=>row[stage].to-row[stage].from+1))].sort((a,b)=>a-b).join('/');
  const drag=[...new Set(g.interactionRanges?.map(row=>row.initial.to-row.drag.to))].sort((a,b)=>a-b).join('/');
  return `| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${counts('initial')} | ${drag} | ${counts('zoomedIn')} | ${counts('final')} | ${mp(g.interactionCpuMs?.rendererMainSingleCorePct)} |`;
}).join('\n');
const failures=grouped.flatMap(g=>g.failures.map(f=>`- ${label(g.engine)}，${g.count} 根，第 ${f.round} 轮。 ${f.failure.replaceAll('\n',' ')}`));
const env=raw.environment;
const markdown=`# 三种图表挂载方式的本地跑分

${env.cpu} · ${env.logicalCpuCount} 逻辑核 · ${Math.round(env.ramBytes/2**30)} GiB RAM · macOS ${env.macOS} · Chrome ${env.chrome} · DPR ${env.deviceScaleFactor} · ${env.collectedAt.slice(0,10)} UTC。Lightweight Charts 使用 npm 生产版 ${env.lightweightCharts}。

数值对为中位数 / P95。每组合各跑 ${raw.trials} 轮。帧间隔是 \`requestAnimationFrame\` 回调间隔，反映浏览器的呈现机会。阈值按未舍入值严格判断。

## 首绘、JS 内存和滚轮拖动

| 历史根数 | 引擎 | 成功轮次 | 首绘 ms | 增量 JS 堆 MiB | 交互帧间隔 ms | rAF < 16.7 ms | 手势阶段墙钟 ms |
|---:|---|---:|---:|---:|---:|---:|---:|
${dataRows}

JS 内存在第一次渲染后强制 GC，再减去挂载前同一夹具的堆基线。增量可能受 JS 引擎分配与回收抖动影响。主线程和进程数据的完整分布见 [summary.json](summary.json)。

| 历史根数 | 引擎 | 开场根数 | 右拖后末根向历史移动 | 滚轮缩小窗口后根数 | 滚轮恢复后根数 | 主线程单核 CPU % |
|---:|---|---:|---:|---:|---:|---:|
${interactionRows}

同样的手势事件会形成不同最终视野。实际事件为右拖 132 CSS px，再各发四次 \`deltaY=-100\` 和 \`deltaY=+100\`。

## 30 Hz 更新

| 历史根数 | 引擎 | 帧间隔 ms | rAF < 16.7 ms | 主线程单核 CPU % | Renderer 进程单核 CPU % | 最终绘制延迟 ms | 帧回调观察到的不同最新价数 |
|---:|---|---:|---:|---:|---:|---:|---:|
${streamRows}

每轮由 Worker 发出同样的 36 条更新，末根覆盖 24 次、追加 12 次。不同最新价数最多 37，含起始时的价格。最终绘制延迟从 Worker 最后一次发送开始计至目标末根的绘制验证。Renderer 进程含多个线程，单核百分比可超过 100%。高频阶段验证了最终时间和值，原始记录还包含源发送和主线程接收时点。

## 轮次波动

| 历史根数 | 引擎 | 首绘最小–最大 ms | 30 Hz 最终延迟最小–最大 ms | 30 Hz 间隔 > 50 ms |
|---:|---|---:|---:|---:|
${variation}

首绘和最终延迟都是小样本分布。交互阶段包含 Playwright 事件发送和浏览器调度，不能用于估计产品内部单次事件处理时间。真实设备、移动端、高 DPR、网络页加载和其它图层组合均需单独测量。

## Gzip 运行时分发

${engines.map(engine=>{const bundle=gzip[engine];return `- ${label(engine)} ${bundle.productBytes.toLocaleString('en-US')} B 产品资产，含测试适配器 ${bundle.bytes.toLocaleString('en-US')} B（${kb(bundle.bytes)}）。`;}).join(String.fromCharCode(10))}

分发以相同共享夹具下可运行的资产为口径。只测试启用的蜡烛和成交量等共用功能，Lumen 生产包仍携带它正常发布的全套功能。

## 失败和复跑

${failures.length?failures.join('\n'):'正式样本全部通过取样校验。'}
粗略内存和 CPU 之外的细节、窗口、蜡烛像素检查及每帧原始读数均可查。 [测试协议和复跑方法](README.md) · [冻结校验和](protocol-sha256.txt) · [原始样本](raw.json) · [完整统计](summary.json)
`;
const report=process.argv[4]??(process.argv[3]?null:new URL('./summary.md',import.meta.url));
if(report)await writeFile(report,markdown);
