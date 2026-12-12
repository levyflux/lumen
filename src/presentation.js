function writeText(node, text) {
  const child=node.firstChild;
  if(child?.nodeType===3&&child===node.lastChild){
    if(child.data!==text)child.data=text;
  }else if(node.textContent!==text)node.textContent=text;
}

// Keep the OHLC and time label elements stable through live replacements.
function mountCandleReadout(root,{terse=false,flashUpdates=false}={}) {
  const doc=root.ownerDocument;
  let labels, amounts, timestamp;
  const lengths=[];
  function write(values, change, time, direction,animate=true,colors) {
    if(!labels){
      amounts=[];
      labels=['O','H','L','C','本根'].map(label=>{
        const field=doc.createElement('span'), amount=doc.createElement('b');
        field.append(terse&&label==='本根'?'':label+' ',amount);
        amounts.push(amount);
        return field;
      });
      timestamp=doc.createElement('time');
    }
    const reattached=timestamp.parentNode!==root;
    if(reattached)root.replaceChildren(...labels,timestamp);
    if(root.className!==direction)root.className=direction;
    for(let i=0;i<4;i++){if(flashUpdates&&animate)flashNumberChange(amounts[i],amounts[i].textContent,values[i],colors);writeText(amounts[i],values[i]);}
    if(labels[4].hidden!==(change===null))labels[4].hidden=change===null;
    if(change!==null){if(flashUpdates&&animate)flashNumberChange(amounts[4],amounts[4].textContent,change,colors);writeText(amounts[4],change);}
    writeText(timestamp,time);
    let changed=reattached;
    for(let i=0;i<5;i++){
      const length=String(i===4?change:values[i]).length;
      if(lengths[i]!==length){lengths[i]=length;changed=true;}
    }
    return changed;
  }
  write.readoutIndex=-1;
  write.showMessage=message=>{
    write.readoutIndex=-1;
    writeText(root,message);
  };
  return write;
}

// Readouts use the same candle and timestamp as the chart crosshair.
function mountInspector(fields, names) {
  return names.map(name=>{
    const row=document.createElement('div'),term=document.createElement('dt'),value=document.createElement('dd');
    term.textContent=name;value.textContent='—';row.append(term,value);fields.append(row);return value;
  });
}
const assetMarks=[['₿','#efbd70'],['Ξ','#aeb7fb'],['≋','#8cdbb6']];
function marketTile(button,market,data,index,formatPrice) {
  const [name,symbol]=market,[glyph,tint]=assetMarks[index];
  const el=(tag,cls,txt='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=txt;return node;};
  const coin=el('span','coin',glyph);coin.style.background=tint;coin.ariaHidden='true';
  const title=el('span','market-name',symbol);title.append(el('small','',name));
  const sample=data.length/5, start=Math.max(0,sample-1440);
  const last=data[data.length-2],change=(last/data[start*5]-1)*100;
  const price=el('span','market-price',formatPrice(last));
  price.append(el('small',change>=0?'rise':'fall',(change>=0?'+':'')+change.toFixed(2)+'%'));
  const values=Array.from({length:48},(_,i)=>data[5*(start+Math.round(i*(sample-start-1)/47))+3]);
  const low=Math.min(...values),high=Math.max(...values);
  const svg=tag=>button.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  const line=svg('svg'),trace=svg('polyline');
  line.setAttribute('viewBox','0 0 148 48');
  line.setAttribute('preserveAspectRatio','none');
  line.setAttribute('aria-hidden','true');
  line.classList.add('spark-line',change>=0?'rise':'fall');
  trace.setAttribute('points',values.map((v,i)=>(i*147/47).toFixed(1)+','+(44-(v-low)/(high-low||1)*40).toFixed(1)).join(' '));
  line.append(trace);
  button.className='watch-row';button.setAttribute('aria-label',name+' · '+symbol);button.title=name+' · 近 24 小时';
  button.replaceChildren(coin,title,line,price);
}

function historyOverview(canvas,slider,windowBox) {
  let paint,pending,latestBars,latestCount;
  function paintVisible(bars,count){
    if(canvas.closest('[hidden]'))return;
    if(!__DIRECT_ONLY__)paint??=createHistoryPainter(canvas);
    if(paint){paint(bars,count);return;}
    latestBars=bars;latestCount=count;
    pending??=import('./history-overview.mjs').then(({createHistoryPainter})=>{
      paint=createHistoryPainter(canvas);
      if(canvas.isConnected&&!canvas.closest('[hidden]'))paint(latestBars,latestCount);
      latestBars=undefined;
    }).catch(()=>{pending=null;});
  }
  let lastCount,lastEnd,lastSpan,lastRange;
  return function update(bars,count,end,span,rangeLabel) {
    paintVisible(bars,count);
    if(count===lastCount && end===lastEnd && span===lastSpan && rangeLabel===lastRange)return;
    const available=count-span;
    if(lastCount===undefined||Boolean(count)!==Boolean(lastCount)){slider.hidden=!count;windowBox.hidden=!count;}
    if(available!==lastCount-lastSpan){
      if(slider.disabled!==(available<=0))slider.disabled=available<=0;
      slider.max=String(Math.max(available,0));
    }
    if(end-span!==lastEnd-lastSpan||available!==lastCount-lastSpan)slider.value=String(end-span);
    if(rangeLabel!==lastRange)slider.setAttribute('aria-valuetext',rangeLabel);
    if(count){
      if(count!==lastCount||end-span!==lastEnd-lastSpan)windowBox.style.left=100*(end-span)/count+'%';
      if(count!==lastCount||span!==lastSpan)windowBox.style.width=100*span/count+'%';
    }
    lastCount=count;lastEnd=end;lastSpan=span;lastRange=rangeLabel;
  };
}

// Render a fixed 24-hour overview independently from the zoomed chart.
function drawSession(canvas,data,first,last){
  if(canvas.closest('[hidden]'))return;
  const w=canvas.width=600,h=canvas.height=80,ctx=canvas.getContext('2d');
  const values=Array.from({length:140},(_,n)=>data[(first+Math.round(n/139*(last-first)))*5+3]);
  const low=Math.min(...values),high=Math.max(...values);
  const y=v=>h-8-(v-low)/(high-low||1)*(h-16);
  const color=getComputedStyle(canvas).color;
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=3;
  values.forEach((v,n)=>n?ctx.lineTo(n*(w-7)/139+2,y(v)):ctx.moveTo(2,y(v)));
  ctx.stroke();ctx.lineTo(w-5,h);ctx.lineTo(2,h);ctx.closePath();
  const fill=ctx.createLinearGradient(0,0,0,h);fill.addColorStop(0,color);fill.addColorStop(1,'transparent');ctx.fillStyle=fill;ctx.globalAlpha=.21;ctx.fill();ctx.globalAlpha=1;
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(w-5,y(values.at(-1)),4,0,Math.PI*2);ctx.fill();
}


function demoTradeAvatar(index) {
  const icon=document.createElement('canvas');
  icon.width=icon.height=32;
  const pen=icon.getContext('2d'),colors=[['#35405b','#b6c7ff'],['#5b392f','#ffbc88'],['#20534e','#84e2cd']];
  const [shade,ink]=colors[index%3];
  pen.fillStyle=shade;pen.fillRect(0,0,32,32);
  pen.fillStyle=ink;
  const faces=[
    ['00100','01110','11111','10101','11111','01010'],
    ['10001','11011','11111','01010','11111','00100'],
    ['01010','11111','10101','11111','00100','01110']
  ];
  faces[index%3].forEach((row,y)=>[...row].forEach((bit,x)=>{if(bit==='1')pen.fillRect(6+x*4,4+y*4,4,4);}));
  return icon.toDataURL();
}

function mountToolRail(root,picker) {
  const buttons=[...root.querySelectorAll('button')];
  // Option values are stable across translations of the rail's accessible names.
  const kinds=new Map(buttons.map((button,i)=>[button,picker.options[i].value]));
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    picker.value=kinds.get(button);
    picker.dispatchEvent(new Event('change'));
  });
  function reflect(){
    for(const button of buttons){
      const pressed=String(kinds.get(button)===picker.value);
      if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
    }
  }
  picker.addEventListener('change',reflect);
  reflect();
  return index=>buttons[index]?.click();
}

// The demo has contiguous, fixed-interval candles. Its range presets operate on
// raw market bars even when the chart is displaying a derived price style.
function mountNavigator(root) {
  const get=id=>root.getElementById(id);
  get('navigator').hidden=false;
  const slider=get('scrub'),summary=get('window-bars'),change=get('window-return');
  const presets=[[get('range-six'),360],[get('range-day'),1440],[get('range-all'),Infinity]];
  let previousBars,previousEnd,previousSpan;
  return (bars,count,end,span,period)=>{
    if(previousBars===bars&&previousEnd===end&&previousSpan===span)return;
    previousBars=bars;previousEnd=end;previousSpan=span;
    slider.style.setProperty('--window-width',100*span/count+'%');
    for(const [button,minutes] of presets){
      const matches=end===count&&(minutes===Infinity?span===count:span*period===minutes);
      button.setAttribute('aria-pressed',String(matches));
    }
    writeText(summary,'可见 K 线 '+span+' 根');
    const first=bars[(end-span)*5],last=bars[end*5-2];
    const pct=first?(last-first)/Math.abs(first)*100:null;
    change.className=pct===null?'':pct<0?'fall':'rise';
    writeText(change,pct===null?'—':(pct>=0?'+':'')+pct.toFixed(2)+'%');
  };
}
