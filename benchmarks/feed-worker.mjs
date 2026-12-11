self.onmessage = ({data:{updates,intervalMs}}) => {
  const start=performance.now();
  const clock=()=>performance.timeOrigin+performance.now();
  const begin=clock();
  let index=0;
  function emit(){
    self.postMessage({ row:updates[index++], begin, emittedAt:clock() });
    if(index<updates.length){
      setTimeout(emit,Math.max(0,start+(index+1)*intervalMs-performance.now()));
    }
  }
  setTimeout(emit,intervalMs);
};
