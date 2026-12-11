export function mountWalletFlowControls({root,model,formatVolume}){
 const doc=root.ownerDocument,make=(tag,text)=>Object.assign(doc.createElement(tag),{textContent:text});
 const choices=make('div','');choices.className='wallet-flow-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label','钱包流分组');
 for(const [group,label] of [['all','全部'],['whale','鲸鱼'],['watched','关注'],['custom','自定义标签']]){const b=make('button',label);b.type='button';b.dataset.flowGroup=group;b.onclick=()=>model.setFilter({group});choices.append(b);}
 const select=make('select','');select.setAttribute('aria-label','自定义钱包标签');select.onchange=()=>model.setFilter({label:select.value,group:'custom'});
 const amount=make('label','最小 USD '),slider=make('input',''),readout=make('output','');slider.type='range';slider.min='0';slider.max='1000000';slider.step='1';slider.setAttribute('aria-label','最小 USD');slider.oninput=()=>model.setFilter({minUsd:Number(slider.value)});amount.append(slider,readout);
 const show=make('label',''),checkbox=make('input','');checkbox.type='checkbox';checkbox.onchange=()=>model.configure({enabled:checkbox.checked});show.append(checkbox,doc.createTextNode('钱包净流量窗格'));
 const unit=make('select','');unit.setAttribute('aria-label','净流量单位');for(const [value,label] of [['usd','USD（仅已估值）'],['base','基础币数量']]){const o=make('option',label);o.value=value;unit.append(o);}unit.onchange=()=>model.configure({unit:unit.value});
 const whale=make('label','鲸鱼 USD ≥ '),threshold=make('input','');threshold.type='number';threshold.min='0';threshold.step='1000';threshold.setAttribute('aria-label','鲸鱼 USD 阈值');threshold.onchange=()=>{const value=Number(threshold.value);if(Number.isFinite(value)&&value>=0)model.configure({whaleUsd:value});};whale.append(threshold);
 root.append(choices,select,amount,show,unit,whale);
 function refresh(){const filter=model.filter,options=model.options;for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.flowGroup===filter.group));
  select.hidden=filter.group!=='custom';const labels=model.labels(),key=JSON.stringify(labels);if(select.dataset.labels!==key){select.dataset.labels=key;select.replaceChildren(new Option('全部宿主标签',''));for(const label of labels){const option=new Option(label,label);option.translate=false;select.add(option);}}select.value=filter.label;
  slider.max=String(Math.max(1000000,filter.minUsd));slider.value=String(filter.minUsd);readout.textContent=formatVolume(filter.minUsd);checkbox.checked=options.enabled;unit.value=options.unit;threshold.value=String(options.whaleUsd);
 }
 refresh();return {refresh};
}
