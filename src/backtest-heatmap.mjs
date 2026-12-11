const neutral='var(--raised,#1b232c)';
export function heatmapCell(cell,format){
 const invalid=cell.valid===false,empty=!invalid&&cell.stats.tradeCount===0;
 return {disabled:invalid,empty,text:invalid||empty?'—':format(cell.stats.netProfit),title:invalid?'无效组合 · '+cell.reason:empty?'无成交 / no trades':'净收益 '+format(cell.stats.netProfit)};
}
// Actual extrema describe results. Only the color magnitude includes zero.
export function heatmapScale(cells){
 let min=Infinity,max=-Infinity;for(const cell of cells)if(cell.valid!==false){min=Math.min(min,cell.stats.netProfit);max=Math.max(max,cell.stats.netProfit);}const empty=min===Infinity,equal=!empty&&min===max,extent=empty?0:Math.max(Math.abs(min),Math.abs(max));
 if(empty)min=max=0;
 const note=empty?'无有效组合':equal?'结果相同 · '+min+(max<=0?' · 无盈利组合':''):max<=0?'无盈利组合 / no profitable combination':'';
 return {min,max,equal,empty,note,color(cell){if(equal||cell.valid===false||cell.stats.tradeCount===0||!cell.stats.netProfit)return neutral;return `rgba(${cell.stats.netProfit>0?'8,153,129':'242,54,69'},${.1+.55*Math.abs(cell.stats.netProfit)/extent})`;}};
}
