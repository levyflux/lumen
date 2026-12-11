// Pure fixture builder: time anchors reference collected visible bars.
export const drawingNames33=['固定范围成交量分布','锚定成交量分布','时间周期弧','艾略特三组合浪','双向箭头','矩形整理','区间最大回撤','区间分位带'];
export function drawingFixture33(v){const times=v.visibleTimes,{low,high}=v.priceBounds,p=(x,y)=>[times[Math.floor((times.length-1)*x)],high-(high-low)*y],row=(name,points,color='accent')=>[name,points[0],points[1]||points[0],points.length===1?'':points.slice(2),{color,style:'solid',width:2}];return [
 row(drawingNames33[0],[p(.04,.8),p(.22,.5)],'study-3'),row(drawingNames33[1],[p(.6,.7)],'accent'),
 row(drawingNames33[2],[p(.06,.9),p(.2,.9)],'study-3'),row(drawingNames33[3],[p(.42,.36),p(.48,.22),p(.54,.34),p(.6,.15),p(.66,.3),p(.72,.19)],'up'),
 row(drawingNames33[4],[p(.62,.82),p(.84,.9)],'up'),row(drawingNames33[5],[p(.74,.43),p(.79,.62),p(.85,.43),p(.92,.62)],'down'),
 row(drawingNames33[6],[p(.45,.6),p(.65,.8)],'down'),row(drawingNames33[7],[p(.26,.52),p(.42,.75)],'study-3')];}
