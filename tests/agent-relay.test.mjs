import test from 'node:test';
import assert from 'node:assert/strict';
import {createAgentRelay} from '../examples/agent/relay.mjs';
async function start(options){const relay=createAgentRelay(options);await new Promise(r=>relay.server.listen(0,'127.0.0.1',r));return {...relay,url:'http://127.0.0.1:'+relay.server.address().port};}
test('loopback relay rejects foreign origins, requires session JSON, validates commands and exchanges HTTP/SSE results',async()=>{
 const relay=await start({timeout:2000});let reader;
 try{
  assert.equal((await fetch(relay.url+'/session',{headers:{Origin:'https://evil.test'}})).status,403);
  assert.equal((await fetch(relay.url+'/command',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"cmd":"getState"}'})).status,403);
  const session=await (await fetch(relay.url+'/session')).json(),headers={'Content-Type':'application/json','X-Lumen-Session':session.token};
  const invalid=await fetch(relay.url+'/command',{method:'POST',headers,body:'{"cmd":"eval","code":"danger"}'});assert.equal(invalid.status,400);
  const noPage=await fetch(relay.url+'/command',{method:'POST',headers,body:'{"cmd":"getState"}'});assert.equal(noPage.status,503);
  const stream=await fetch(relay.url+'/events?token='+session.token);reader=stream.body.getReader();let buffer='';
  const pending=fetch(relay.url+'/command',{method:'POST',headers,body:'{"cmd":"getState"}'});
  while(!buffer.includes('data: ')){const chunk=await reader.read();buffer+=new TextDecoder().decode(chunk.value);}
  const message=JSON.parse(buffer.split('data: ')[1].split('\n')[0]);assert.deepEqual(message.command,{cmd:'getState'});
  const result=await fetch(relay.url+'/result',{method:'POST',headers,body:JSON.stringify({id:message.id,result:{ok:true,data:{symbol:'ETH'}}})});assert.equal(result.status,200);assert.deepEqual(await (await pending).json(),{ok:true,data:{symbol:'ETH'}});
  assert.equal((await fetch(relay.url+'/.env')).status,404);assert.equal((await fetch(relay.url+'/examples/agent/')).status,200);
 }finally{await reader?.cancel();await relay.close();}
});
test('read-only relay rejects mutations before forwarding to a page',async()=>{
 const relay=await start({readOnly:true});try{const session=await (await fetch(relay.url+'/session')).json();assert.equal(session.readOnly,true);const response=await fetch(relay.url+'/command',{method:'POST',headers:{'Content-Type':'application/json','X-Lumen-Session':session.token},body:'{"cmd":"setTheme","theme":"light"}'});assert.equal(response.status,403);assert.equal((await response.json()).error.code,'READ_ONLY');}finally{await relay.close();}
});
test('agent relay serves only the exact root token stylesheet and keeps private/unlisted paths blocked',async()=>{
 const relay=await start({});try{const css=await fetch(relay.url+'/dist/design-tokens.css');assert.equal(css.status,200);assert.match(css.headers.get('content-type'),/^text\/css/);assert.match(await css.text(),/--type-axis/);for(const path of ['/dist/design-tokens.css.bak','/other.css','/package.json','/%2eprivate/design-tokens.css'])assert.equal((await fetch(relay.url+path)).status,404,path);}finally{await relay.close();}
});
