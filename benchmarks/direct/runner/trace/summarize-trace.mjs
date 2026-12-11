import { engines } from '../order.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const dir=resolve(process.argv[2]??fileURLToPath(new URL('.',import.meta.url)));
const raw=JSON.parse(await readFile(join(dir,'trace-raw.json'),'utf8'));
const times=event=>Number.isFinite(event.tts)&&Number.isFinite(event.tdur)&&Number.isFinite(event.dur);
const end=event=>event.ts+event.dur;
const threadEnd=event=>event.tts+event.tdur;
const within=(point,span)=>point.ts>=span.ts&&point.ts<=end(span);
const phaseNames=['interaction','feed'];

function deltas(items){
  return items.slice(1).map((item,i)=>{
    const before=items[i];
    const elapsedUs=end(item)-end(before);
    const threadCpuUs=threadEnd(item)-threadEnd(before);
    assert(elapsedUs>0&&threadCpuUs>=0,JSON.stringify({elapsedUs,threadCpuUs}));
    return {elapsedUs,threadCpuUs,fromUs:end(before),toUs:end(item)};
  });
}

function phaseStats(events,sample,phase){
  const range=sample.intervals[phase];
  const pid=sample.renderer.pid, tid=sample.renderer.tid;
  const observed=events.filter(event=>event.pid===pid&&event.ts>=range.start&&event.ts<=range.end);
  const main=observed.filter(event=>event.tid===tid);
  const begin=main.filter(event=>event.name==='BeginMainThreadFrame'&&event.ph==='I');
  const trees=new Set(begin.map(event=>event.args.layerTreeId));
  assert.equal(trees.size,1,'Expected one layer tree in a phase');
  const [layerTreeId]=trees;
  const candidates=main.filter(event=>event.name==='ProxyMain::BeginMainFrame'&&event.ph==='X'&&end(event)<=range.end)
    .sort((a,b)=>a.ts-b.ts);
  assert.equal(candidates.length,begin.length,'Unmatched renderer main-frame tasks');
  assert(candidates.length>0&&candidates.every(times),'Frame-task thread timing unavailable');
  const commits=main.filter(event=>event.name==='ProxyMain::BeginMainFrame::commit'&&event.ph==='X');
  const pipeline=candidates.map(event=>{
    const markers=begin.filter(marker=>within(marker,event));
    assert.equal(markers.length,1,'Expected a nested BeginMainThreadFrame marker');
    const commit=commits.filter(item=>within(item,event)&&end(item)<=end(event));
    assert(commit.length<=1,'Unexpected overlapping frame commits');
    return {event,frameId:markers[0].args.data.frameId,committed:commit.length===1};
  });
  assert.equal(pipeline.filter(frame=>frame.committed).length,commits.length,'Unmatched commits');
  const draws=observed.filter(event=>event.tid!==tid&&event.name==='DrawFrame'&&event.ph==='I'&&event.args.layerTreeId===layerTreeId);
  const drawTasks=observed.filter(event=>event.tid!==tid&&event.name==='MainFrame.Draw'&&event.ph==='X');
  const drawTimings=draws.map(marker=>{
    const linked=drawTasks.filter(task=>task.tid===marker.tid&&within(marker,task)&&times(task));
    if(linked.length!==1)return {frameSeqId:marker.args.frameSeqId,tid:marker.tid,ts:marker.ts,threadCpuUs:null};
    return {frameSeqId:marker.args.frameSeqId,tid:marker.tid,ts:marker.ts,threadCpuUs:linked[0].tdur};
  });
  return {
    layerTreeId,
    frameTasks:pipeline.map(({event,frameId,committed})=>({
      frameId,committed,ts:event.ts,wallUs:event.dur,tts:event.tts,threadCpuUs:event.tdur,
    })),
    mainFrameCadence:deltas(candidates),
    committedFrameCadence:deltas(pipeline.filter(item=>item.committed).map(item=>item.event)),
    compositorDrawTasks:drawTimings,
  };
}

const values=[];
const invalid=[];
for(const sample of raw.samples){
  if(sample.status!=='ok'){
    invalid.push({engine:sample.engine,count:sample.count,round:sample.round,failure:sample.failure});
    continue;
  }
  try{
    const compressed=await readFile(join(dir,sample.trace.filename));
    assert.equal(createHash('sha256').update(compressed).digest('hex'),sample.trace.sha256);
    const {traceEvents}=JSON.parse(gunzipSync(compressed));
    const {round,engine,count,renderer,rssBeforeMount,rssAfterMount,rssAfterTrace}=sample;
    const measurements=Object.fromEntries(phaseNames.map(phase=>[phase,phaseStats(traceEvents,sample,phase)]));
    values.push({round,engine,count,renderer,rssBeforeMount,rssAfterMount,rssAfterTrace,...measurements});
  }catch(error){
    invalid.push({engine:sample.engine,count:sample.count,round:sample.round,failure:error.message});
  }
}

const dist=values=>{
  const a=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!a.length)return null;
  const middle=Math.floor(a.length/2);
  return {n:a.length,min:a[0],median:a.length%2?a[middle]:(a[middle-1]+a[middle])/2,
    p95:a[Math.ceil(.95*a.length)-1],max:a.at(-1)};
};

const groups=[];
for(const count of [10000,100000])for(const engine of engines){
  const samples=values.filter(sample=>sample.count===count&&sample.engine===engine);
  const all=raw.samples.filter(sample=>sample.count===count&&sample.engine===engine);
  const rss={
    activeMountMiB:dist(samples.map(sample=>sample.rssAfterMount.activeKiB/1024)),
    activeIncreaseMiB:dist(samples.map(sample=>(sample.rssAfterMount.activeKiB-sample.rssBeforeMount.activeKiB)/1024)),
    allRendererMountMiB:dist(samples.map(sample=>sample.rssAfterMount.allRendererKiB/1024)),
    allRendererIncreaseMiB:dist(samples.map(sample=>(sample.rssAfterMount.allRendererKiB-sample.rssBeforeMount.allRendererKiB)/1024)),
    activePostTraceMiB:dist(samples.map(sample=>sample.rssAfterTrace.activeKiB/1024)),
  };
  const phases={};
  for(const phase of phaseNames){
    const tasks=samples.flatMap(sample=>sample[phase].frameTasks);
    const frameCadence=samples.flatMap(sample=>sample[phase].mainFrameCadence);
    const commitCadence=samples.flatMap(sample=>sample[phase].committedFrameCadence);
    const draws=samples.flatMap(sample=>sample[phase].compositorDrawTasks);
    const ms=rows=>rows.filter(row=>Number.isFinite(row.threadCpuUs)).map(row=>row.threadCpuUs/1000);
    phases[phase]={
      frameTasks:tasks.length,
      committedFrameTasks:tasks.filter(frame=>frame.committed).length,
      compositorDrawMarkers:draws.length,
      compositorDrawCpuCoverage:draws.filter(event=>Number.isFinite(event.threadCpuUs)).length,
      mainFrameTaskCpuMs:dist(ms(tasks)),
      committedFrameTaskCpuMs:dist(ms(tasks.filter(frame=>frame.committed))),
      betweenMainFramesCpuMs:dist(ms(frameCadence)),
      betweenCommittedFramesCpuMs:dist(ms(commitCadence)),
      betweenCommittedFramesWallMs:dist(commitCadence.map(row=>row.elapsedUs/1000)),
      mainCadenceCpuExceedsWall:frameCadence.filter(row=>row.threadCpuUs>row.elapsedUs+20).length,
      committedCadenceCpuExceedsWall:commitCadence.filter(row=>row.threadCpuUs>row.elapsedUs+20).length,
      committedCadenceSensitivityCpuMs:dist(ms(commitCadence.filter(row=>row.threadCpuUs<=row.elapsedUs+20))),
      maxCadenceClockExcessUs:Math.max(0,...frameCadence.map(row=>row.threadCpuUs-row.elapsedUs),
        ...commitCadence.map(row=>row.threadCpuUs-row.elapsedUs)),
      compositorDrawTaskCpuMs:dist(ms(draws)),
      perRunBetweenCommittedFramesMedianCpuMs:dist(samples.map(sample=>dist(ms(sample[phase].committedFrameCadence))?.median)),
      belowStrict16_7Ms:ms(commitCadence).filter(time=>time<16.7).length,
    };
  }
  groups.push({count,engine,valid:samples.length,total:all.length,rss,...phases});
}
const summary={environment:raw.environment,protocol:raw.protocol,traceCategories:raw.categories,groups,invalid};
await writeFile(join(dir,'trace-derived.json'),JSON.stringify(values,null,2)+'\n');
await writeFile(join(dir,'trace-summary.json'),JSON.stringify(summary,null,2)+'\n');

const label=engine=>({lumen:'Lumen 0.5.1 iframe',direct:'Lumen 直挂',lwc:'Lightweight Charts'}[engine]);
const pair=(distribution,places=2)=>distribution
  ?distribution.median.toFixed(places)+' / '+distribution.p95.toFixed(places):'—';
const spread=distribution=>distribution?distribution.min.toFixed(2)+'–'+distribution.max.toFixed(2):'—';
const phaseTable=phase=>groups.map(g=>{
  const row=g[phase];
  return `| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${row.committedFrameTasks}/${row.frameTasks} | ${pair(row.mainFrameTaskCpuMs,3)} | ${pair(row.betweenMainFramesCpuMs)} | ${pair(row.betweenCommittedFramesCpuMs)} | ${row.belowStrict16_7Ms}/${row.betweenCommittedFramesCpuMs?.n??0} | ${pair(row.compositorDrawTaskCpuMs,3)} |`;
}).join('\n');
const diagnostics=groups.flatMap(g=>phaseNames.map(phase=>{
  const row=g[phase], labelPhase=phase==='feed'?'30 Hz 更新':'滚轮与拖动';
  return `| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${labelPhase} | ${row.mainCadenceCpuExceedsWall} | ${row.committedCadenceCpuExceedsWall} | ${(row.maxCadenceClockExcessUs/1000).toFixed(3)} | ${pair(row.committedCadenceSensitivityCpuMs)} | ${row.compositorDrawCpuCoverage}/${row.compositorDrawMarkers} |`;
})).join('\n');
const rssTable=groups.map(g=>
  `| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${g.valid}/${g.total} | ${pair(g.rss.activeMountMiB)} | ${pair(g.rss.activeIncreaseMiB)} | ${pair(g.rss.allRendererMountMiB)} | ${pair(g.rss.activePostTraceMiB)} |`,
).join('\n');
const variation=groups.map(g=>
  `| ${g.count.toLocaleString('en-US')} | ${label(g.engine)} | ${spread(g.interaction.perRunBetweenCommittedFramesMedianCpuMs)} | ${spread(g.feed.perRunBetweenCommittedFramesMedianCpuMs)} | ${spread(g.rss.activeMountMiB)} |`,
).join('\n');
const md=`# 主线程帧 CPU 和 renderer RSS 补测

Chrome ${raw.environment.chrome} · ${raw.environment.cpu} · macOS ${raw.environment.macOS}。每组合目标 ${raw.trials} 轮，表中为中位数 / P95。单位为毫秒或 MiB。与[未启用 trace 的五轮基线](../summary.md)独立。

## 帧 CPU 口径

**帧任务 CPU** 读取 renderer 主线程 \`ProxyMain::BeginMainFrame\` complete 事件的 \`tdur\`。每个任务要求恰有一条 \`BeginMainThreadFrame\` 标记，并用嵌套的 \`ProxyMain::BeginMainFrame::commit\` 判定是否提交。**帧任务之间 CPU** 与 **提交之间 CPU** 分别对相邻任务、相邻提交任务的 \`tts + tdur\` 作差，衡量同一线程在两个完成点之间的全部 CPU 忙时。后者包含数据传输处理、指标重算、事件处理和未提交帧期间的 CPU。两种口径都使用 Chrome 的线程 CPU 时钟。个别短区间的 CPU 与墙钟存在归账或采样边界偏差，单区间精度有下述限制。

**合成绘制任务 CPU** 取同一 renderer、同一图层树另一线程上，与 \`DrawFrame\` 标记嵌套对齐的 \`MainFrame.Draw\` 任务 \`tdur\`，缺少匹配时保留缺口。它不代表 GPU 作业耗时或屏幕呈现耗时。trace 只为诊断开启，记录和归帧的代价适用于两侧。提交间分布会随跳帧和每次合并的更新数量变化。

## 滚轮与拖动

| 根数 | 引擎 | 提交 / 主帧任务 | 帧任务 CPU ms | 帧任务之间 CPU ms | 提交之间 CPU ms | 提交区间 CPU < 16.7 ms | 合成绘制任务 CPU ms |
|---:|---|---:|---:|---:|---:|---:|---:|
${phaseTable('interaction')}

## 30 Hz 更新

| 根数 | 引擎 | 提交 / 主帧任务 | 帧任务 CPU ms | 帧任务之间 CPU ms | 提交之间 CPU ms | 提交区间 CPU < 16.7 ms | 合成绘制任务 CPU ms |
|---:|---|---:|---:|---:|---:|---:|---:|
${phaseTable('feed')}

## 线程时钟诊断

原始线程 CPU 值完整保留。当线程 CPU 比墙钟多 20 µs 以上时，单独计数。下表同时列出排除相应区间后的中位数 / P95，便于检查结论是否依赖时钟异常。最大超额含两种帧间区间。

| 根数 | 引擎 | 阶段 | 主帧任务之间异常数 | 提交之间异常数 | 最大 CPU 超额 ms | 排除异常后提交之间 CPU ms | 合成绘制任务 CPU 覆盖 |
|---:|---|---|---:|---:|---:|---:|---:|
${diagnostics}

## Renderer RSS

| 根数 | 引擎 | 成功轮次 | 首绘后活动 renderer MiB | 活动 renderer 较挂载前增量 MiB | 首绘后 renderer 树合计 MiB | Trace 停止后活动 renderer MiB |
|---:|---|---:|---:|---:|---:|---:|
${rssTable}

RSS 为 macOS \`ps\` 单点驻留内存，活动 PID 来自实际页面 trace。renderer 树合计可能重复计算共享页，两个数字均不含 GPU 进程。

## 轮次波动

| 根数 | 引擎 | 交互提交之间 CPU 各轮中位数范围 ms | 高频提交之间 CPU 各轮中位数范围 ms | 首绘后活动 RSS 各轮范围 MiB |
|---:|---|---:|---:|---:|
${variation}

${invalid.length?invalid.map(row=>`- ${row.engine} ${row.count} 第 ${row.round} 轮未纳入汇总。 ${row.failure}`).join('\n'):'所有正式补测均通过采样和归帧校验。'}
CPU 帧分布合并各轮捕捉到的同口径事件，RSS 每组合用 ${raw.trials} 轮数据，样本很少时 P95 等于最大值。 [协议与复跑](README.md) · [完整汇总](trace-summary.json) · [逐帧衍生数据](trace-derived.json) · [原始样本与压缩 trace 索引](trace-raw.json)
`;
await writeFile(join(dir,'trace-summary.md'),md);
if(invalid.length)process.exitCode=1;
