// Test harness only. Buffer REAL HTTP responses briefly while measuring a gesture.
// No synthetic responses, endpoint/product hooks, skipped source updates or replay.
export function createResponseGate(){let barrier=null;return {hold(){if(barrier)throw Error('Nested live-tail measurement');let resolve;const promise=new Promise(r=>resolve=r);barrier={promise,resolve};let released=false;return ()=>{if(released)return;released=true;const previous=barrier;barrier=null;previous?.resolve();};},async wait(){while(barrier)await barrier.promise;},release(){const previous=barrier;barrier=null;previous?.resolve();}};}
export async function installLiveTailGate(page){
 const gate=createResponseGate(),pattern='**/api/**',matches=url=>['/api/live','/api/candles'].includes(new URL(url).pathname);
 let disposed=false;const deliveries=new Set();
 const handler=async route=>{if(!matches(route.request().url()))return route.continue();try{const response=await route.fetch();await gate.wait();const delivery=route.fulfill({response});deliveries.add(delivery);try{await delivery;}finally{deliveries.delete(delivery);}}catch(error){if(!disposed&&!page.isClosed()){try{await route.abort();}catch{} }} };
 await page.route(pattern,handler);
 return {async measure(fn){const release=gate.hold();try{await Promise.allSettled([...deliveries]);return await fn();}finally{release();}},async dispose(){disposed=true;gate.release();await page.unroute(pattern,handler);}};
}
