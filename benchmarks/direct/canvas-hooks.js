(() => {
  const proto=CanvasRenderingContext2D.prototype;
  const originals=new Map();
  const targets=new WeakMap();
  const methodNames=['clearRect','fillRect','strokeRect','fill','stroke','fillText','strokeText','drawImage','putImageData'];
  let group=null, serial=0, checked=0, recorded=false;
  const record=[];
  globalThis.canvasDiagnostic=record;
  // Start only after mount's own clock is set and stop after confirming one
  // drawable batch. Reference qualification and its final pixel read stay intact.
  for(const name of methodNames){
    const original=proto[name];
    if(typeof original!=='function')continue;
    originals.set(name,original);
    proto[name]=function(...args){
      if(!recorded && globalThis.phases?.length){
        const canvas=this.canvas;
        let target=targets.get(canvas);
        if(target===undefined){
          target=canvas.id==='plot'||!!canvas.closest('#surface');
          if(canvas.isConnected)targets.set(canvas,target);
        }
        if(target){
          if(!group){
            group={id:++serial,firstWall:performance.now(),lastWall:0,operations:0};
            console.timeStamp('phase13:canvas:start:'+group.id);
            queueMicrotask(()=>{
              const batch=group;
              group=null;
              // The thread marker precedes pixel readback. This envelope
              // includes the rest of the same task after the last Canvas call.
              console.timeStamp('phase13:canvas:flush:'+batch.id);
              let counts=[];
              try{counts=globalThis.bench.pixels();}catch{}
              batch.pixelCounts=counts;
              batch.complete=counts.length===2&&counts.every(n=>n>=50);
              record.push(batch);
              checked++;
              if(batch.complete||checked>=8){
                recorded=true;
                for(const [method,handler] of originals)proto[method]=handler;
              }
            });
          }
          group.operations++;
          const result=Reflect.apply(original,this,args);
          group.lastWall=performance.now();
          return result;
        }
      }
      return Reflect.apply(original,this,args);
    };
  }
})();
