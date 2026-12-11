// CSS-pixel rectangles relative to the chart canvas. No market state is mutated.
export function rectsOverlap(a,b,padding=0){
  return a.left<b.right+padding&&a.right>b.left-padding&&a.top<b.bottom+padding&&a.bottom>b.top-padding;
}

export function createProtectedRectRegistry(onChange=()=>{}){
  const entries=new Map();
  function read(){
    return [...entries].flatMap(([key,value])=>{
      const rect=typeof value==='function'?value():value;if(!rect)return [];
      const {left,top,right,bottom}=rect;
      if(![left,top,right,bottom].every(Number.isFinite)||left>right||top>bottom)throw TypeError('Protected rectangles require finite ordered CSS-pixel bounds');
      return [{...rect,left,top,right,bottom,kind:rect.kind||'registered:'+String(key)}];
    });
  }
  return {register(key,rect){const had=entries.has(key),old=entries.get(key);entries.set(key,rect);try{read();}catch(error){if(had)entries.set(key,old);else entries.delete(key);throw error;}onChange();return ()=>{if(entries.get(key)===rect){entries.delete(key);onChange();}};},rects:read,clear(){entries.clear();}};
}
