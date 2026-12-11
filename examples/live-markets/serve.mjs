import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {openJournal,startGateway} from './gateway.mjs';
import {INTERVALS} from './timeframes.mjs';

export function liveServer(feed){
  const files=new Map([['/','./index.html'],['/live.css','../../dist/live.css'],['/live.mjs','./live.mjs'],['/timeframes.mjs','./timeframes.mjs'],['/alert-stream.mjs','./alert-stream.mjs'],
    ['/src/design-tokens.mjs','../../src/design-tokens.mjs'],['/lib/watchlist.mjs','../../lib/watchlist.mjs'],['/watchlist-launcher.mjs','../../src/watchlist-launcher.mjs'],['/dist/direct.mjs','../../dist/direct.mjs'],['/adapters.mjs','../real-markets/adapters.mjs']]);
  const session=randomUUID();
  return createServer(async(req,res)=>{
    if(req.method!=='GET'){res.writeHead(405,{Allow:'GET'}).end();return;}
    const route=req.url.split('?')[0];
    if(route==='/api/candles'){
      const interval=new URL(req.url,'http://localhost').searchParams.get('interval');
      if(!Object.hasOwn(INTERVALS,interval)){res.writeHead(400).end();return;}
      try{const data=await feed.candles(interval);res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(data));}
      catch{res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({error:'历史读取中，请重试'}));}return;
    }
    if(route==='/api/trades'){
      const query=new URL(req.url,'http://localhost').searchParams;
      const before=Number(query.get('before')),tid=Number(query.get('tid'));
      if(!query.has('tid') || !Number.isSafeInteger(before) || before<=0 || !Number.isSafeInteger(tid) || tid<0){res.writeHead(400).end();return;}
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(feed.older(before,tid)));return;
    }
    if(route==='/api/live'){
      const tag=req.headers['if-none-match']||'';
      const knownBlock=tag.startsWith('"'+session+'-')?new URL(req.url,'http://localhost').searchParams.get('block'):null;
      const data=feed.view(knownBlock),etag='"'+session+'-'+data.revision+'"';
      if(req.headers['if-none-match']===etag){res.writeHead(304,{ETag:etag}).end();return;}
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-cache',ETag:etag}).end(JSON.stringify(data));return;
    }
    // Only generated sibling UI assets; API/gateway routes above are unchanged.
    const file=files.get(route)||(/^\/dist\/direct-[-a-zA-Z0-9]+\.mjs$/.test(route)?'../..'+route:null);
    if(!file){res.writeHead(404).end();return;}
    try{const body=await readFile(new URL(file,import.meta.url));
      res.writeHead(200,{'Content-Type':({'html':'text/html','mjs':'text/javascript','css':'text/css'})[file.split('.').pop()]+'; charset=utf-8'}).end(body);
    }catch{res.writeHead(500).end();}
  });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(typeof WebSocket==='undefined')throw Error('Please use Node.js 22.4 or later');
  const journal=await openJournal(resolve(process.env.LUMEN_DATA_DIR||'.lumen-live'));
  let feed;
  const server=liveServer({view:block=>feed.view(block),candles:interval=>feed.candles(interval),older:(t,id)=>feed.older(t,id)});
  server.on('error',e=>{console.error(e.message);process.exitCode=1;});
  server.listen(Number(process.env.PORT??4177),'127.0.0.1',()=>{
    feed=startGateway(journal);console.log('Lumen Live  http://127.0.0.1:'+server.address().port+'/');
  });
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{server.close();await feed?.close();process.exit();});
}
