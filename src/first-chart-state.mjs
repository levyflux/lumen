// getState has no dependency on command schemas, editors or the agent bridge.
// Keep the JSON/error contract and secret redaction of the full command owner.
export function stateCommand(command,read,closed=false){
 if(command?.cmd!=='getState')return;
 if(!command||![Object.prototype,null].includes(Object.getPrototypeOf(command))||Object.keys(command).some(k=>k!=='cmd'))return {ok:false,error:{code:'VALIDATION',message:'getState accepts only cmd',path:'$'}};
 if(closed)return {ok:false,error:{code:'DESTROYED',message:'Chart is destroyed',path:''}};
 const data=read();return {ok:true,data:JSON.parse(JSON.stringify({...data,alerts:(data.alerts||[]).map(row=>{const copy=structuredClone(row);if(copy.options?.webhook)delete copy.options.webhook;return copy;})}))};
}
