// Loopback only. Serve the prebuilt chart, the two examples and their snapshots.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

const prefix='/examples/real-markets/';
const files=new Map([
  ['/dist/direct.mjs', [new URL('../../dist/direct.mjs',import.meta.url),'text/javascript']],
  ...['index.html','page.mjs','adapters.mjs','page.css','data/dex.json','data/cex.json','data/pair.json'].map(name=>{
    const mime={html:'text/html',mjs:'text/javascript',css:'text/css',json:'application/json'};
    return [prefix+name,[new URL(name,import.meta.url),mime[name.split('.').pop()]]];
  })
]);

export function marketServer(market){
  if(!['dex','cex','pair'].includes(market))throw Error('Choose dex, cex or pair');
  return createServer(async(req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
    const route=req.url.split('?')[0];
    if(route==='/'){res.writeHead(302,{Location:prefix+'index.html?market='+market}).end();return;}
    const file=files.get(route)||(/^\/dist\/direct-[-a-zA-Z0-9]+\.mjs$/.test(route)?[new URL('../..'+route,import.meta.url),'text/javascript']:null);
    if(!file){res.writeHead(404).end();return;}
    try{
      const body=await readFile(file[0]);
      res.writeHead(200,{'Content-Type':file[1]+'; charset=utf-8','Cache-Control':'no-store'});
      res.end(req.method==='HEAD'?undefined:body);
    }catch{res.writeHead(500).end('Example file unavailable');}
  });
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const market=process.argv[2], port=Number(process.env.PORT??({dex:4174,cex:4175,pair:4176}[market]));
  const flags=process.argv.slice(3);
  if(flags.length){
    if(flags[0]!=='--refresh')throw Error('Use --refresh before capture options');
    const script=fileURLToPath(new URL('./capture.py',import.meta.url));
    const python=process.env.PYTHON??(process.platform==='win32'?'python':'python3');
    const result=spawnSync(python,[script,market,...flags.slice(1)],{stdio:'inherit'});
    if(result.error)console.error(result.error.message);
    if(result.status!==0){
      console.error('Capture failed. Start without --refresh to use the saved snapshot.');
      process.exit(result.status??1);
    }
  }
  const server=marketServer(market);
  server.on('error',error=>{console.error(error.message);process.exitCode=1;});
  server.listen(port,'127.0.0.1',()=>console.log('Lumen '+market.toUpperCase()+'  http://127.0.0.1:'+server.address().port+'/'));
}
