import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
const raw=JSON.parse(readFileSync(new URL('./raw.json',import.meta.url),'utf8'));
const sizes=[10000,100000];
function stats(values){
  const sorted=values.slice().sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const mid=Math.floor(sorted.length/2);
  return {median:sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2,
    p95:sorted[Math.ceil(sorted.length*.95)-1],min:sorted[0],max:sorted.at(-1)};
}
assert.equal(raw.samples.length,10);
const results={};
for(const count of sizes){
  const group=raw.samples.filter(item=>item.count===count);
  assert.equal(group.length,5);
  const passed=group.filter(item=>item.status==='ok');
  const raf=passed.flatMap(item=>item.feed.frames);
  const get=path=>stats(passed.map(row=>path.split('.').reduce((value,key)=>value[key],row)));
  results[count]={
    passed:passed.length,total:group.length,firstMs:get('first.ms'),settledMs:get('feed.settleMs'),
    feedWallMs:get('feed.feedMs'),observedQuotes:get('feed.observedQuoteValues'),
    mainCpuPercent:get('feed.mainCpuPercent'),rafMs:stats(raf),rafTotal:raf.length,
    rafOver50ms:raf.filter(value=>value>50).length,
    canvas:passed[0]?.firstStudies.fullCanvas,
    labelsInitiallyInViewport:passed[0]?.firstStudies.labels.filter(item=>item.inViewport).map(item=>item.key),
    bottomScrollOffset:passed[0]?.scrolledStudies?.scrollTop??0,
    failures:group.filter(item=>item.status==='failed').map(item=>({round:item.round,error:item.failure})),
  };
}
writeFileSync(new URL('./summary.json',import.meta.url),JSON.stringify({protocol:raw.protocol,chrome:raw.chrome,results},null,2)+'\n');
const fmt=v=>v?.toFixed(2)??'—';
const row=s=>s ? fmt(s.median)+' / '+fmt(s.p95) : '—';
const lines=[
  '# Lumen 默认六窗格补充测量',
  '',
  '这是 Lumen 单独的默认六窗格负载。原比较仍采用关闭指标的冻结协议。本测量不将结果用于与关闭指标的其他图表排名。',
  '',
  '使用同一 1500 × 1080 浏览器视口与 DPR 1、固定 1000 × 480 图表视口、928 像素价格绘图区、116 根可见蜡烛和同一份种子 OHLCV。每轮以 30 Hz 发送 36 条更新，覆盖末根 24 次、追加 12 次。',
  '',
  '| 历史根数 | 样本通过 | 首绘 ms 中位 / P95 | 30Hz rAF 间隔 ms 中位 / P95 | 最终绘制延迟 ms 中位 / P95 | 可观察价格数中位 / P95 | 主线程占单核 % 中位 / P95 |',
  '| ---: | ---: | --- | --- | --- | --- | --- |',
  ...sizes.map(size=>{const t=results[size];return '| '+size+' | '+t.passed+'/'+t.total+' | '+[t.firstMs,t.rafMs,t.settledMs,t.observedQuotes,t.mainCpuPercent].map(row).join(' | ')+' |';}),
  '',
  'P95 对五次采样为最大值。rAF 是浏览器呈现机会间隔，样本来自每组五次更新。可观察价格数包含基准价格，最大 37。最终绘制延迟从 Worker 发出最后一次更新开始，到确认最后一根价格和时间完成的下一次 rAF。',
  '',
  'EMA 20、RSI 14、MACD、随机 K/D、ATR 与 OBV 的界面终值均由独立数值参考交叉检查。实际可滚动画布尺寸如下，首绘画面之下的副图可通过界面自带的「浏览副图」进入。',
  '',
  ...sizes.map(size=>{const t=results[size];return '- '+size+' 根，画布 '+(t.canvas?.join(' × ')??'未通过')+'，初始完整显示 '+(t.labelsInitiallyInViewport?.join('、')??'未通过')+'，浏览后滚动 '+t.bottomScrollOffset+' px。';}),
  '',
  '产品及测试入口 SHA-256、实际首尾读数与全部抽样记录见 [raw.json](raw.json)。汇总数据见 [summary.json](summary.json)。',
];
for(const count of sizes)for(const sample of results[count].failures)lines.push('- '+count+' 第 '+sample.round+' 轮未通过，'+sample.error);
writeFileSync(new URL('./summary.md',import.meta.url),lines.join('\n')+'\n');
console.log(JSON.stringify(results,null,2));
