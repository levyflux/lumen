// Opt-in local example, HTTP/SSE only. No gateway, wallet or external service.
import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,randomUUID} from 'node:crypto';
import {validateCommand,commandIsReadOnly} from '../../src/agent-commands.mjs';
export function createAgentRelay({root=resolve(fileURLToPath(new URL('../../',import.meta.url))),readOnly=false,timeout=15000}={}){
 const token=randomBytes(24).toString('base64url'),pending=new Map();let client;
 const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
 const failure=(code,message)=>({ok:false,error:{code,message,path:'$'}});
 async function body(req){let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>8*1024*1024)throw Error('Body too large');}return JSON.parse(text);}
 const server=createServer(async(req,res)=>{
  const origin='http://127.0.0.1:'+server.address().port;
  if(req.headers.host!=='127.0.0.1:'+server.address().port||req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'){send(res,403,failure('ORIGIN','Loopback same-origin only'));return;}
  const url=new URL(req.url,origin);
  try{
   if(req.method==='GET'&&url.pathname==='/session'){send(res,200,{token,readOnly});return;}
   if(req.method==='GET'&&url.pathname==='/events'){
    if(url.searchParams.get('token')!==token){send(res,403,failure('TOKEN','Invalid local session'));return;}
    client?.end();client=res;res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive'});res.write(': connected\n\n');res.on('close',()=>{if(client===res)client=null;});return;
   }
   if(req.method==='POST'&&['/command','/result'].includes(url.pathname)){
    if(req.headers['x-lumen-session']!==token||!req.headers['content-type']?.startsWith('application/json')){send(res,403,failure('TOKEN','JSON session header required'));return;}
    const input=await body(req);
    if(url.pathname==='/result'){const entry=pending.get(input.id);if(!entry){send(res,404,failure('NOT_FOUND','Unknown request'));return;}if(typeof input.result?.ok!=='boolean'){send(res,400,failure('RESULT','Invalid result'));return;}clearTimeout(entry.timer);pending.delete(input.id);send(entry.res,200,input.result);send(res,200,{ok:true});return;}
    const checked=validateCommand(input);if(!checked.ok){send(res,400,checked);return;}
    if(readOnly&&!commandIsReadOnly(input)){send(res,403,failure('READ_ONLY','Relay is read-only'));return;}
    if(!client){send(res,503,failure('NO_PAGE','Open the relay page first'));return;}
    if(pending.size>=32){send(res,429,failure('BUSY','Local relay queue full'));return;}
    const id=randomUUID(),timer=setTimeout(()=>{pending.delete(id);send(res,504,failure('TIMEOUT','Page did not reply'));},timeout);pending.set(id,{res,timer});res.on('close',()=>{clearTimeout(timer);pending.delete(id);});client.write('data: '+JSON.stringify({id,command:checked.command})+'\n\n');return;
   }
   if(req.method!=='GET'){send(res,405,failure('METHOD','GET/POST only'));return;}
   if(url.pathname==='/'){res.writeHead(302,{Location:'/examples/agent/?relay=1'}).end();return;}
   const pathname=decodeURIComponent(url.pathname),filePath=pathname.endsWith('/')?pathname+'index.html':pathname;
   if(!/^\/(?:examples\/|src\/|dist\/(?:direct[-.\w]*\.mjs|design-tokens\.css)$|lib\/(?:lumen|lumen-element|sdk|market-metrics|watchlist)\.mjs$)/.test(filePath)||filePath.split('/').some(p=>p.startsWith('.'))){send(res,404,failure('NOT_FOUND','Static path unavailable'));return;}
   const file=await realpath(resolve(root,'.'+filePath));if(relative(root,file).startsWith('..')){send(res,403,failure('PATH','Outside project'));return;}
   const data=await readFile(file),type={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'}[extname(file)];if(!type){send(res,404,failure('TYPE','Unsupported static type'));return;}
   res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'}).end(data);
  }catch(error){send(res,error.code==='ENOENT'?404:400,failure('REQUEST',error.message));}
 });
 return {server,close(){client?.end();for(const entry of pending.values()){clearTimeout(entry.timer);send(entry.res,503,failure('CLOSED','Relay closed'));}pending.clear();return new Promise(r=>server.close(r));}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const relay=createAgentRelay({readOnly:process.env.LUMEN_AGENT_READ_ONLY==='1'}),port=Number(process.env.LUMEN_AGENT_PORT||4180);relay.server.listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+relay.server.address().port+'/ (leave this terminal running)'));
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await relay.close();process.exit(0);});
}
