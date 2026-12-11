import {builtinIndicators} from './indicator-builtins.mjs';
const fail=(id,field,message)=>{throw new TypeError(`Indicator ${id||'<unknown>'}: ${field} ${message}`);};
const sources=['open','high','low','close','volume'];
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
const colors=value=>nonempty(value)&&(/^[a-z][\w-]*$/i.test(value)||/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)||/^(?:rgb|hsl)a?\([\d\s.,%+-]+\)$/i.test(value));
function validateValue(id,input,value){
 const field='inputs.'+input.key;
 if(input.type==='number'){
  if(!Number.isFinite(value))fail(id,field,'must be a finite number');
  if(input.min!==undefined&&value<input.min||input.max!==undefined&&value>input.max)fail(id,field,'is outside min/max');
  if(input.step!==undefined){const steps=(value-(input.min??0))/input.step;if(Math.abs(steps-Math.round(steps))>1e-7)fail(id,field,'must match step');}
 }else if(input.type==='source'&&!sources.includes(value))fail(id,field,'must be open/high/low/close/volume');
 else if(input.type==='color'&&!colors(value))fail(id,field,'must be a color or token name');
 else if(input.type==='boolean'&&typeof value!=='boolean')fail(id,field,'must be boolean');
 if(input.type==='string'&&(typeof value!=='string'||value.length>256))fail(id,field,'must be text up to256 characters');
 return value;
}
function checkedDefinition(def){
 const id=def?.id;
 if(!nonempty(id)||!/^[a-z][\w.-]*$/i.test(id))fail(id,'id','must start with a letter and contain letters, digits, _, . or -');
 if(!nonempty(def.name))fail(id,'name','is required');
 if(def.shortName!==undefined&&!nonempty(def.shortName))fail(id,'shortName','must be text');
 if(def.aliases!==undefined&&(!Array.isArray(def.aliases)||def.aliases.some(v=>!nonempty(v))))fail(id,'aliases','must be text[]');
 if(def.category!==undefined&&!nonempty(def.category))fail(id,'category','must be text');
 if(!['overlay','separate'].includes(def.pane))fail(id,'pane','must be overlay or separate');
 if(typeof def.compute!=='function')fail(id,'compute','must be a function');
 if(def.update!==undefined&&typeof def.update!=='function')fail(id,'update','must be a function');
 if(!Array.isArray(def.inputs))fail(id,'inputs','must be an array');
 const seen=new Set();
 for(const input of def.inputs){
  if(!input||!nonempty(input.key)||seen.has(input.key)||['__proto__','constructor','prototype'].includes(input.key))fail(id,'inputs.key','must be unique and safe');seen.add(input.key);
  if(!nonempty(input.label)||!['number','source','color','boolean','string'].includes(input.type))fail(id,'inputs.'+input.key,'requires label and a supported type');
  for(const key of ['min','max','step'])if(input[key]!==undefined&&(!Number.isFinite(input[key])||(key==='step'&&input[key]<=0)))fail(id,'inputs.'+input.key+'.'+key,'must be finite (step > 0)');
  if(input.min!==undefined&&input.max!==undefined&&input.min>input.max)fail(id,'inputs.'+input.key,'min must be <= max');
  validateValue(id,input,input.default);
 }
 if(!Array.isArray(def.outputs)||!def.outputs.length)fail(id,'outputs','must be a nonempty array');seen.clear();
 for(const [i,o] of def.outputs.entries()){
  if(!o||!nonempty(o.key)||seen.has(o.key)||['__proto__','constructor','prototype'].includes(o.key))fail(id,'outputs.key','must be unique and safe');seen.add(o.key);
  if(!nonempty(o.label)||!['line','histogram','area','band'].includes(o.style)||!colors(o.color))fail(id,'outputs.'+o.key,'requires label, style and color');
  if(o.style==='band'&&i===def.outputs.length-1)fail(id,'outputs.'+o.key,'band needs a following output for its lower edge');
 }
 if(def.precision!==undefined&&(!Number.isInteger(def.precision)||def.precision<0||def.precision>12))fail(id,'precision','must be an integer from 0 to 12');
 if(def.range!==undefined&&def.range!=='auto'&&(!Number.isFinite(def.range?.min)||!Number.isFinite(def.range?.max)||def.range.min>=def.range.max))fail(id,'range','requires finite min < max');
 if(def.levels!==undefined&&(!Array.isArray(def.levels)||def.levels.some(l=>!Number.isFinite(l?.value)||!nonempty(l.label))))fail(id,'levels','requires finite values and labels');
 return Object.freeze({...def,aliases:def.aliases&&Object.freeze([...def.aliases]),inputs:Object.freeze(def.inputs.map(i=>Object.freeze({...i}))),outputs:Object.freeze(def.outputs.map(o=>Object.freeze({...o}))),range:typeof def.range==='object'?Object.freeze({...def.range}):def.range,levels:def.levels&&Object.freeze(def.levels.map(l=>Object.freeze({...l})))});
}
// SDK and the bundled direct renderer can be imported together. A realm-local
// symbol shares one registry without requiring a host bundler or extra dependency.
const registryKey=Symbol.for('lumen.indicator-registry.v1');
const registry=globalThis[registryKey]??=( {defs:new Map(),listeners:new Set()} );
export function registerIndicator(def){const checked=checkedDefinition(def);if(registry.defs.has(checked.id))fail(checked.id,'id','is already registered');registry.defs.set(checked.id,checked);notify();return checked.id;}
export function unregisterIndicator(id){const removed=registry.defs.delete(id);if(removed)notify();return removed;}
export function listIndicators(){return [...registry.defs.values()];}
// Definitions and math are loaded once per realm. The original ten definitions
// remain immediately available. Failed imports can be retried by the caller.
export function loadBuiltinIndicators(){
 if(registry.extendedLoaded)return Promise.resolve(listIndicators());
 return registry.extendedPending??=(import('./indicator-extended.mjs').then(async module=>{
  for(const def of await module.allBuiltinIndicators())if(!registry.defs.has(def.id)){const checked=checkedDefinition(def);registry.defs.set(def.id,checked);markBuiltinIndicator(def.id);}
  registry.extendedLoaded=true;notify();return listIndicators();
 }).finally(()=>{registry.extendedPending=null;}));
}
export const hasIndicator=id=>registry.defs.has(id);
export function indicatorDefinition(id){const def=registry.defs.get(id);if(!def)fail(id,'id','is not registered');return def;}
export function markBuiltinIndicator(id){const def=registry.defs.get(id);if(def){registry.builtinDefinitions??=new Map();registry.builtinDefinitions.set(id,def);}}
export function isBuiltinIndicator(id){return registry.builtinDefinitions?.get(id)===registry.defs.get(id);}
export function subscribeIndicators(fn){registry.listeners.add(fn);return ()=>registry.listeners.delete(fn);}
function notify(){for(const fn of registry.listeners)fn();}
export function indicatorParams(def,input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))fail(def.id,'params','must be an object');
 for(const key of Object.keys(input))if(!def.inputs.some(i=>i.key===key))fail(def.id,'params.'+key,'is not declared');
 return Object.fromEntries(def.inputs.map(i=>[i.key,validateValue(def.id,i,Object.hasOwn(input,i.key)?input[i.key]:i.default)]));
}
if(!registry.builtinsInstalled){registry.builtinDefinitions=new Map();for(const def of builtinIndicators())if(!registry.defs.has(def.id)){const checked=checkedDefinition(def);registry.defs.set(def.id,checked);registry.builtinDefinitions.set(def.id,checked);}registry.builtinsInstalled=true;}

export function createIndicatorRunner(id,params={}){
 const def=indicatorDefinition(id),values=Object.freeze(indicatorParams(def,params));let outputs,state={},dirty=0,previousLength=0,input,needsFull=true;
 function context(index,length=input.length){
  const {bars,time,volumeBasis='base'}=input;
  const ctx={length,index,intervalMs:input.intervalMs,params:values,state,outputs:outputs||{},volumeBasis,time};
  for(const [name,offset] of sources.map((s,i)=>[s,i]))ctx[name]=i=>bars[i*5+offset];
  return ctx;
 }
 function checked(result,ctx,incremental){
  if(result===undefined&&incremental)result=ctx.outputs;
  if(!result||typeof result!=='object')fail(id,incremental?'update':'compute','must return an output record');
  const next={};
  for(const o of def.outputs){
   let line=result[o.key];
   if(incremental&&typeof line==='number'){line=Array.from(outputs[o.key]);line[ctx.index]=result[o.key];}
   if(!line||typeof line.length!=='number'||line.length!==ctx.length)fail(id,'outputs.'+o.key,'must have length '+ctx.length);
   for(let i=incremental?ctx.index:0;i<ctx.length;i++)if(typeof line[i]!=='number'||!Number.isFinite(line[i])&&!Number.isNaN(line[i]))fail(id,'outputs.'+o.key+'['+i+']','must be finite or NaN');
   next[o.key]=line;
  }
  return next;
 }
 return {definition:def,params:values,
  setData(next,from=0){input=next;dirty=Math.min(dirty,from);if(from===0)needsFull=true;},
  get(){
   if(!input)return undefined;
   if(!needsFull&&dirty>=input.length&&previousLength===input.length&&outputs)return outputs;
   try{
    const incremental=!!(!needsFull&&outputs&&def.update&&dirty>=previousLength-1&&input.length>=previousLength);
    if(!incremental){state={};outputs=checked(def.compute(context(input.length-1)),context(input.length-1),false);}
    else for(let i=dirty;i<input.length;i++){const ctx=context(i,i+1);outputs=checked(def.update(ctx,i),ctx,true);}
    previousLength=input.length;dirty=input.length;needsFull=false;return outputs;
   }catch(error){if(error?.message?.startsWith('Indicator '+id+':'))throw error;fail(id,'compute/update',error?.message||String(error));}
  }
 };
}

function safeStorage(){try{return globalThis.localStorage;}catch{return undefined;}}
export function createIndicatorCollection({scope='chart',storage=safeStorage(),onChange=()=>{}}={}){
 let key='lumen.indicators.v1:'+scope;let rows=[],sequence=0,input;
 const runners=new Map(),unresolved=new Set();let pendingLoad,loadError,disposed=false;
 function restore(){rows=[];unresolved.clear();try{const saved=JSON.parse(storage?.getItem(key)||'null');if(saved?.version===1&&Array.isArray(saved.rows)){const keys=new Set();rows=saved.rows.filter(r=>typeof r?.key==='string'&&!keys.has(r.key)&&keys.add(r.key)&&typeof r.id==='string'&&r.params&&typeof r.params==='object'&&!Array.isArray(r.params));}}catch{}if(!registry.extendedLoaded)for(const r of rows)if(!registry.defs.has(r.id))unresolved.add(r.id);}
 restore();
 const persist=()=>{try{storage?.setItem(key,JSON.stringify({version:1,rows:rows.filter(r=>!r.transient)}));}catch{}};
 function changed(){persist();onChange();}
 function ensureRows(){
  if(pendingLoad||registry.extendedLoaded||!rows.some(r=>!registry.defs.has(r.id)))return;
  loadError=undefined;
  pendingLoad=loadBuiltinIndicators().then(()=>{if(!disposed)onChange();},error=>{loadError=error;if(!disposed)onChange();}).finally(()=>{pendingLoad=null;});
 }
 function paramsFor(id,params){if(!registry.defs.has(id)&&!registry.extendedLoaded){if(!nonempty(id)||!/^[a-z][\w.-]*$/i.test(id))fail(id,'id','must be a valid identifier');unresolved.add(id);if(!params||typeof params!=='object'||Array.isArray(params))fail(id,'params','must be an object');return {...params};}return indicatorParams(indicatorDefinition(id),params);}

 function activeRows(){const active=[];for(const r of rows)try{active.push({...r,params:indicatorParams(indicatorDefinition(r.id),r.params)});}catch{}return active;}
 const unsubscribe=subscribeIndicators(()=>{runners.clear();onChange();});
 const api={
  get scope(){return key;},
  open(scope){const next='lumen.indicators.v1:'+scope;if(next===key)return;key=next;runners.clear();restore();ensureRows();onChange();},
  add(id,params={},options={}){const normalized=paramsFor(id,params);let itemKey;do{itemKey='indicator-'+(++sequence);}while(rows.some(r=>r.key===itemKey));rows.push({key:itemKey,id,params:normalized,...(options.persist===false?{transient:true}:{})});ensureRows();changed();return itemKey;},
  remove(itemKey){const index=rows.findIndex(r=>r.key===itemKey);if(index<0)return false;rows.splice(index,1);runners.delete(itemKey);changed();return true;},
  list:activeRows,
  async ready(){if(registry.extendedLoaded)loadError=undefined;ensureRows();await pendingLoad;if(loadError)throw loadError;for(const r of rows)if(unresolved.has(r.id))indicatorParams(indicatorDefinition(r.id),r.params);unresolved.clear();return api.list();},
  update(itemKey,params){const row=rows.find(r=>r.key===itemKey);if(!row)fail(itemKey,'key','is not an active instance');if(!params||typeof params!=='object'||Array.isArray(params))fail(row.id,'params','must be an object');row.params=paramsFor(row.id,{...row.params,...params});ensureRows();runners.delete(itemKey);changed();},
  setData(next,from=0){input=next;for(const runner of runners.values())runner.setData(next,from);},
  definition(itemKey){const row=rows.find(r=>r.key===itemKey);return row&&indicatorDefinition(row.id);},
  invalidate(itemKey){runners.delete(itemKey);onChange();},
  get(itemKey){let runner=runners.get(itemKey);if(!runner){const row=activeRows().find(r=>r.key===itemKey);if(!row)return;runner=createIndicatorRunner(row.id,row.params);if(input)runner.setData(input);runners.set(itemKey,runner);}return runner.get();},
  destroy(){disposed=true;unsubscribe();runners.clear();}
 };ensureRows();return api;
}
