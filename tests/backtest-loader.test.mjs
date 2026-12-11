import test from 'node:test';
import assert from 'node:assert/strict';
import {deferredBacktest} from '../src/backtest-loader.mjs';
test('unused backtest proxy stays unloaded; pending work can cancel before import resolves and later retry',async()=>{
 let imports=0,release,calls=0;const feature={run:async()=>{calls++;return 10;},sweep:async()=>20,cancel(){},clear(){},destroy(){}};const proxy=deferredBacktest(()=>{imports++;return new Promise(r=>release=r);});assert.equal(imports,0);const rejected=assert.rejects(proxy.backtest({}),{name:'AbortError'});proxy.backtest.cancel();await Promise.resolve();release(feature);await rejected;assert.equal(calls,0);assert.equal(await proxy.backtest({}),10);assert.equal(imports,1);proxy.destroy();
});
test('late feature completion after chart destroy is disposed and never starts work',async()=>{
 let resolve,disposed=0,started=0;const proxy=deferredBacktest(()=>new Promise(r=>resolve=r)),rejected=assert.rejects(proxy.backtest({}),{name:'AbortError'});await Promise.resolve();proxy.destroy();resolve({run(){started++;},destroy(){disposed++;}});await rejected;assert.equal(disposed,1);assert.equal(started,0);
});
test('clear invalidates a pending panel show without discarding strategy registration',async()=>{
 let release,shown=0,registered=0;const proxy=deferredBacktest(()=>new Promise(r=>release=r));const shownPromise=assert.rejects(proxy.backtest.show(),{name:'AbortError'}),registration=proxy.backtest.register('host',()=>{});proxy.backtest.clear();await Promise.resolve();release({show(){shown++;},register(){registered++;return 'host';},clear(){},destroy(){}});await shownPromise;assert.equal(await registration,'host');assert.equal(shown,0);assert.equal(registered,1);proxy.destroy();
});
