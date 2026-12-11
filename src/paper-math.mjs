const finitePositive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
export function decimalsForStep(step){if(!finitePositive(step))throw TypeError('Invalid price/quantity step');const [base,exp='0']=String(step).toLowerCase().split('e');return Math.max(0,Math.min(20,(base.split('.')[1]?.length||0)-Number(exp)));}
export function roundStep(value,step,{floor=false}={}){if(!Number.isFinite(value)||!finitePositive(step))throw TypeError('请输入有效数值');const units=value/step,result=(floor?Math.floor(units+1e-8):Math.round(units))*step;return Number(result.toFixed(decimalsForStep(step)));}
export function paperPrecision(info={},last=1){const tick=finitePositive(info.minMove)?info.minMove:finitePositive(info.priceScale)?1/info.priceScale:Math.abs(last)>=100?.01:Math.abs(last)>=1?.001:Number('1e'+(Math.floor(Math.log10(Math.max(Math.abs(last),1e-8)))-4)),qtyStep=finitePositive(info.qtyStep)?info.qtyStep:Number('1e-'+Math.max(0,Math.min(8,Math.ceil(Math.log10(Math.max(Math.abs(last),1)))+1)));return {tick,priceDecimals:decimalsForStep(tick),qtyStep,minQty:finitePositive(info.minQty)?info.minQty:qtyStep,qtyDecimals:decimalsForStep(qtyStep)};}
export const priceText=(value,precision)=>Number.isFinite(value)?roundStep(value,precision.tick).toFixed(precision.priceDecimals):'—';
export const quantityText=(value,p)=>{if(!Number.isFinite(value))return '—';const text=roundStep(value,p.qtyStep).toFixed(p.qtyDecimals);return text.includes('.')?text.replace(/\.?0+$/,'')||'0':text;};
export function paperPreview(input,state,info={}){
 const p=paperPrecision(info,state.last?.close||1),side=input.side||'buy',type=input.type||'market',mode=input.sizeMode||'quantity',amount=Number(input.quantity),lev=Number(input.leverage??1),sign=side==='buy'?1:-1;
 if(!['buy','sell'].includes(side)||!['market','limit','stop'].includes(type)||!['quantity','usd','percent','riskUsd','riskPercent'].includes(mode))throw TypeError('无效的订单类型');
 if(!finitePositive(amount)||!finitePositive(lev)||lev<1||lev>100)throw RangeError('数量与杠杆必须有效（1–100倍）');
 const raw=type==='market'?state.last?.close:roundStep(Number(input.price),p.tick);if(!finitePositive(raw))throw RangeError('请输入有效委托价');
 const tp=input.tp==null||input.tp===''?null:roundStep(Number(input.tp),p.tick),sl=input.sl==null||input.sl===''?null:roundStep(Number(input.sl),p.tick),settings=state.settings,entry=raw*(1+(type==='limit'?0:sign*settings.slippage)),rate=type==='limit'?settings.maker:settings.taker;
 if(tp!==null&&(!finitePositive(tp)||(tp-entry)*sign<=0)||sl!==null&&(!finitePositive(sl)||(entry-sl)*sign<=0))throw RangeError('止盈/止损须位于入场价的正确方向');
 const unitPnl=target=>{const exit=target*(1-sign*settings.slippage);return sign*(exit-entry)-entry*rate-exit*settings.taker;};
 let qty;if(mode==='quantity')qty=amount;else if(mode==='usd')qty=amount/raw;else if(mode==='percent'){if(amount>100)throw RangeError('权益比例不能超过100%');qty=state.equity*amount/100*lev/raw;}else {if(sl===null)throw RangeError('风险定仓需要止损价');if(mode==='riskPercent'&&amount>100)throw RangeError('风险比例不能超过100%');const loss=-unitPnl(sl);if(loss<=0)throw RangeError('止损距离必须大于零');qty=(mode==='riskPercent'?state.equity*amount/100:amount)/loss;}
 qty=roundStep(qty,p.qtyStep,{floor:true});if(qty<p.minQty)throw RangeError('计算数量低于最小下单数量 '+p.minQty);
 const notional=qty*entry,fee=notional*rate,margin=notional/lev,total=margin+fee,loss=sl===null?null:-unitPnl(sl)*qty,reward=tp===null?null:unitPnl(tp)*qty;
 return {precision:p,quantity:qty,entry,notional,fee,margin,total,loss,lossPercent:loss===null?null:loss/state.equity*100,reward,rr:loss>0&&reward!==null?reward/loss:null,liquidation:lev>1?entry*(1-sign/lev):null,insufficient:(state.position&&state.position.side!==side?Math.max(0,qty-state.position.quantity)*entry/lev+fee>state.available+state.margin+1e-9:total>state.available+1e-9),input:{side,type,sizeMode:'quantity',quantity:qty,price:raw,leverage:lev,tp,sl}};
}
export function dockWidth(width){return width>768?Math.max(0,Math.min(328,Math.floor(width-360))):0;}
