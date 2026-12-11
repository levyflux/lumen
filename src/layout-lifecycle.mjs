// Hidden panes have no Chart: public destroy() releases subscriptions/Workers/rAF.
// Cancellation resolves waiters immediately even if host history never resolves;
// late values still have one disposal owner.
export function createPaneLifecycle({start,stop,cancel=()=>{}}){const slots=new Map();let closed=false;function hide(index){const s=slots.get(index);if(!s)return;s.visible=false;slots.delete(index);s.abort();if(s.value)stop(index,s.value);else cancel(index);}
 return {async show(index){if(closed)return;let s=slots.get(index);if(s?.visible)return s.pending;s={visible:true,value:null};slots.set(index,s);const aborted=new Promise(resolve=>{s.abort=()=>resolve(undefined);}),work=Promise.resolve().then(()=>s.visible&&!closed?start(index):undefined).then(value=>{if(closed||slots.get(index)!==s||!s.visible){if(value)stop(index,value);return;}s.value=value;return value;});s.pending=Promise.race([work,aborted]);return s.pending;},hide,get:index=>slots.get(index)?.value,get size(){return slots.size;},destroy(){closed=true;for(const index of [...slots.keys()])hide(index);}};
}
