import {compileUserScript} from './script-compile.mjs';
import {loadBuiltinIndicators} from './indicator-registry.mjs';
import {ScriptError} from './script-language.mjs';
import {runScript} from './script-engine.mjs';
self.onmessage=async event=>{try{await loadBuiltinIndicators();const {source,data,inputs,realtimeState,libraries}=event.data;const result=runScript(await compileUserScript(source,{libraries}),data,inputs,{realtimeState});self.postMessage({ok:true,result});}catch(e){self.postMessage({ok:false,error:e instanceof ScriptError?e.diagnostic():{code:'RUNTIME',message:String(e.message).slice(0,256),line:1,col:1}});}};
self.postMessage({ready:true});
