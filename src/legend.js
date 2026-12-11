// Preserve the focused button when the crosshair moves. Only its readout changes.
function createStudyLegend(root, readouts, onToggle,{flashUpdates=false,translate=String,onSettings=()=>{},onRemove=()=>{},onResize=()=>{}}={}) {
  const entries = new Map();
  const primary = root.querySelector('[data-study-labels="main"]') || root;
  const panes = root.querySelector('[data-study-labels="panes"]') || root;
  let initialized=false;const lastPresentation=[];const presentationFields=['key','name','shortName','shown','readout','compact','color','valueColor','editable','paneY','annualized','annualDirection','detailName'];
  function writeAttribute(button,key,value){
    if(button.getAttribute(key)!==value)button.setAttribute(key,value);
  }
  function create(key) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'legend-item';
    button.dataset.series = key;
    button.onclick = () => onToggle(key);
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox','0 0 20 16');
    icon.setAttribute('aria-hidden','true');
    const path = document.createElementNS(icon.namespaceURI,'path');
    path.setAttribute('d','M1 8Q10 -4 19 8Q10 20 1 8ZM12.5 8a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0Z');
    const slash = document.createElementNS(icon.namespaceURI,'path');
    slash.setAttribute('d','M2 1L18 15');slash.setAttribute('class','slash');
    icon.append(path,slash);
    const title = document.createElement('span');
    title.className = 'series-name';
    const shortTitle = document.createElement('span');
    shortTitle.className = 'series-short-name';
    shortTitle.setAttribute('aria-hidden','true');
    const swatch = document.createElement('i');
    swatch.className = 'series-color';
    swatch.setAttribute('aria-hidden','true');
    const value = document.createElement('b');
    value.className = 'series-readout';
    const annual=document.createElement('span');annual.className='series-annualized';annual.hidden=true;
    button.append(swatch,icon,title,shortTitle,value,annual);
    const row=document.createElement('div');row.className='legend-row';row.append(button);
    const actions=document.createElement('span');actions.className='legend-actions';
    for(const [label,path,click]of [['显隐','M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z',()=>onToggle(key)],['参数','M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6',()=>onSettings(key)],['移除','M4 6h16M9 3h6M6 6l1 15h10l1-15',()=>onRemove(key)]]){const control=document.createElement('button');control.type='button';control.className='legend-control';control.setAttribute('aria-label',label+' '+key);control.title=label;control.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="'+path+'"/></svg>';control.onclick=click;actions.append(control);}
    row.append(actions);row.onpointerenter=row.onpointerleave=()=>onResize();
    entries.set(key,{row,button,title,shortTitle,value,swatch,annual});
    return entries.get(key);
  }
  function render(series,{animate=true,colors}={}) {
    let changed=!initialized||series.length!==lastPresentation.length,updated=changed,structure=changed;
    initialized=true;
    for(let i=0;i<series.length;i++){
      const next=series[i],prev=lastPresentation[i];
      if(prev&&presentationFields.every(key=>Object.is(prev[key],next[key])))continue;
      updated=true;
      if(!prev||prev.key!==next.key||(prev.paneY===undefined)!==(next.paneY===undefined))structure=true;
      if(!prev||prev.key!==next.key||prev.name!==next.name||prev.shortName!==next.shortName||
         prev.shown!==next.shown||prev.paneY!==next.paneY||prev.editable!==next.editable||
         String(prev.compact??prev.readout??'').length!==String(next.compact??next.readout??'').length||
         String(prev.annualized||'').length!==String(next.annualized||'').length)changed=true;
      lastPresentation[i]={...next};
    }
    lastPresentation.length=series.length;
    if(!updated)return false;
    if(structure){
      const active=new Set(series.map(s=>s.key));
      for(const [key,entry] of entries)if(!active.has(key)){entry.row.remove();entries.delete(key);}
    }
    let primaryIndex=0,paneIndex=0;
    series.forEach((rowData,i)=>{
      const {key,name,shortName,shown,readout,compact,color,valueColor,editable=true,paneY,annualized,annualDirection}=rowData;
      const entry=entries.get(key)||create(key),{row,button,title,shortTitle,value,swatch,annual}=entry;
      const hasPane=paneY!==undefined,parent=hasPane?panes:primary,index=hasPane?paneIndex++:primaryIndex++;
      if(structure&&parent.children[index]!==row)parent.insertBefore(row,parent.children[index]||null);
      if(entry.presentation===lastPresentation[i])return;
      const old=entry.presentation;entry.presentation=lastPresentation[i];
      if(!old||old.name!==name)title.textContent=name;
      const mobileTitle=shortName||name;
      if(!old||(old.shortName||old.name)!==mobileTitle)shortTitle.textContent=mobileTitle;
      const nextValue=shown?(compact??readout??''):'';
      if(!old||old.editable!==rowData.editable)for(const action of row.children[1].children)if(action!==row.children[1].children[0]&&action.hidden===editable)action.hidden=!editable;
      if(entry.readoutInk!==(valueColor||'')){entry.readoutInk=valueColor||'';value.style.color=entry.readoutInk;}
      if(swatch.hidden!==!color)swatch.hidden=!color;
      if(color&&old?.color!==color)swatch.style.setProperty('--legend-color',color);
      const oldValue=old?.shown?(old.compact??old.readout??''):'';
      if(nextValue!==oldValue){
        if(flashUpdates&&animate)flashNumberChange(value,oldValue,nextValue,colors);
        writeText(value,nextValue);
      }
      if(annual.hidden!==(!shown||!annualized))annual.hidden=!shown||!annualized;const annualClass='series-annualized '+(annualDirection||'');if(annual.className!==annualClass)annual.className=annualClass;writeText(annual,annualized||'');
      writeAttribute(button,'aria-pressed',String(shown));
      writeAttribute(button,'aria-label',name);
      writeAttribute(button,'title',translate(shown?'隐藏':'显示')+' '+name+(shown&&readout?' · '+readout:''));
      if(shown&&readout)writeAttribute(button,'aria-description',readout);
      else if(old?.shown&&old.readout)button.removeAttribute('aria-description');
      if(hasPane){
        if(!button.hasAttribute('data-pane'))button.setAttribute('data-pane','');
        if(row.dataset.legendPane===undefined)row.dataset.legendPane='';const top=paneY+'px';
        if(row.style.getPropertyValue('--legend-pane-y')!==top)row.style.setProperty('--legend-pane-y',top);
      }else if(button.hasAttribute('data-pane')){
        button.removeAttribute('data-pane');delete row.dataset.legendPane;row.style.removeProperty('--legend-pane-y');
      }
    });
    let text='';
    for(const row of series)if(row.shown&&row.readout)text+=(text?'    ·    ':'')+row.detailName+' '+row.readout;
    writeText(readouts,text);return changed;
  }
  return {render,invalidate(){lastPresentation.length=0;},caption:()=>lastPresentation.filter(s=>s.shown).map(s=>[s.name,s.readout].filter(Boolean).join(' ')).join('  ·  ')};
}

// Single-select controls remain compatible with older integrations. Both paths
// update the same ordered sets, so the controls never diverge.
function mountStudyPicker({overlays, panes, root, preset, clear, defaultPanes, initialPanes, onChange}) {
  const controls = [overlays, panes];
  const noSelection = '关闭';
  const selected = [new Set(), new Set()];
  if(initialPanes!==undefined){
    if(!Array.isArray(initialPanes))throw RangeError('Unknown initial indicator pane');
    if(initialPanes.length){
      const allowed=new Set([...panes.querySelectorAll('optgroup option')].map(option=>option.value));
      if(initialPanes.some(key=>!allowed.has(key)))throw RangeError('Unknown initial indicator pane');
    }
  }
  const choices = [new Map(), new Map()];
  const summaries = controls.map(control=>control.querySelector('[value=combined]'));

  function sync(group) {
    const keys=selected[group], control=controls[group], combined=summaries[group];
    const hidden=keys.size<2, summary='已选 '+keys.size+' 项';
    if(combined.hidden!==hidden)combined.hidden=hidden;
    if(combined.text!==summary)combined.text=summary;
    const value=hidden?(keys.values().next().value??noSelection):'combined';
    if(control.value!==value)control.value=value;
    for(const [key,input] of choices[group]){
      const checked=keys.has(key);
      if(input.checked!==checked)input.checked=checked;
    }
  }

  // Callers pass an option selected by the native control, or the built-in
  // pane preset. The full menu catalog is needed only when it is opened.
  function replace(group, keys) {
    selected[group].clear();
    for(const key of keys)if(key && key!==noSelection && key!=='combined')selected[group].add(key);
    sync(group);
  }

  const section=root.closest('details'),menu=root.closest('.indicator-menu')||section;
  let loading=false,closed=false;
  function stopChoices(){
    menu.removeEventListener('toggle',mountChoices);
    if(section!==menu)section.removeEventListener('toggle',mountChoices);
  }
  async function mountChoices(){
    if(!menu.open||!section.open||loading||closed)return;
    loading=true;
    try{
      const mount=__DIRECT_ONLY__?(await import('./study-choices.mjs')).mountStudyChoices:mountStudyChoices;
      if(!closed&&menu.open&&section.open){
        mount({root,overlays,panes,choices,selected,sync,onChange});
        stopChoices();
      }
    }catch(error){if(!closed)root.textContent=error.message;}
    finally{loading=false;}
  }

  controls.forEach((control, group) => {
    const initial = control.value;
    replace(group,group===1&&initial===noSelection?(initialPanes??defaultPanes):[initial]);
    control.addEventListener('change', () => {
      const key = control.value;
      if (key === 'combined') return;
      replace(group,[key]);
      onChange(selected[group]);
    });
  });
  menu.addEventListener('toggle',mountChoices);
  if(section!==menu)section.addEventListener('toggle',mountChoices);
  mountChoices();

  preset.addEventListener('click', () => {
    replace(0,[]);
    replace(1,defaultPanes);
    onChange(['VOL',...selected[0],...selected[1]]);
  });
  clear.addEventListener('click', () => {
    replace(0,[]);
    replace(1,[]);
    onChange([]);
  });

  return {
    overlays:selected[0],panes:selected[1],destroy(){closed=true;stopChoices();},
    remove(key){for(let i=0;i<2;i++){selected[i].delete(key);sync(i);}onChange([]);},
    setPane(key,enabled){
      if(![...panes.querySelectorAll('optgroup option')].some(option=>option.value===key))return;
      if(enabled)selected[1].add(key);else selected[1].delete(key);
      sync(1);onChange(enabled?[key]:[]);
    }
  };
}
