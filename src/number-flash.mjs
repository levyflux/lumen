const active=new WeakMap(),preferences=new WeakMap();
export function reducedMotion(view){
  let preference=preferences.get(view);
  if(!preference){
    const media=view.matchMedia('(prefers-reduced-motion: reduce)');
    preference={reduced:media.matches};
    media.addEventListener?.('change',event=>{preference.reduced=event.matches;});
    preferences.set(view,preference);
  }
  return preference.reduced;
}
function numeric(value){
  const text=String(value).replaceAll(',','').trim();
  const match=text.match(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
  if(!match)return NaN;
  const unit=text.slice(match[0].length).trim()[0];
  return Number(match[0])*({K:1e3,M:1e6,B:1e9}[unit]||1);
}
// A background-only tint; first values, unchanged text and reduced motion stay still.
export function flashNumberChange(node,previous,next,colors){
  if(previous===next||typeof node.animate!=='function'||node.getRootNode?.().host?.dataset.lumenAnimations==='off')return;
  const tint=active.get(node),a=tint&&tint.text===previous?tint.value:numeric(previous),b=numeric(next),view=node.ownerDocument?.defaultView;
  if(!Number.isFinite(a)||!Number.isFinite(b)||a===b||!view||reducedMotion(view))return;
  const token=b>a?'up':'down';
  const ink=colors?.[token]??view.getComputedStyle(node).getPropertyValue('--'+token).trim();
  const frames=()=>[{backgroundColor:`color-mix(in srgb, ${ink} 18%, transparent)`},{backgroundColor:'transparent'}];
  if(tint?.animation.play&&(tint.ink===ink||tint.animation.effect?.setKeyframes)){
    if(tint.ink!==ink)tint.animation.effect.setKeyframes(frames());
    tint.ink=ink;tint.text=next;tint.value=b;
    tint.animation.currentTime=0;
    if(tint.animation.playState!=='running')tint.animation.play();
    return;
  }
  tint?.animation.cancel();
  const animation=node.animate(frames(),{duration:120,easing:'linear'});
  active.set(node,{ink,animation,text:next,value:b});
}
