// Historical benchmark inputs can still be a single module beside its wrappers.
import {existsSync,readdirSync} from 'node:fs';
import {basename,dirname,join} from 'node:path';

export function directEntry(root) {
  const entry=join(root,'dist','direct.mjs');
  return existsSync(entry)?entry:join(root,'direct.mjs');
}

export function standalonePage(root) {
  const page=join(root,'dist','index.html');
  return existsSync(page)?page:join(root,'index.html');
}

export function siblingChunks(entry) {
  return readdirSync(dirname(entry))
    .filter(name=>/^direct-(?!dev-)[\w-]+\.mjs$/.test(name)&&name!==basename(entry))
    .map(name=>[name,join(dirname(entry),name)]);
}

// The iframe benchmark exposes its SDK at /lumen/sdk.mjs, including for old
// snapshots. Resolve the current wrapper's relative imports from that URL.
export function sdkRoutes(root) {
  const organized=existsSync(join(root,'lib','sdk.mjs'));
  const lib=organized?join(root,'lib'):root;
  const routes={'/lumen/sdk.mjs':join(lib,'sdk.mjs'),'/lumen/market-metrics.mjs':join(lib,'market-metrics.mjs')};
  if(organized){
    routes['/lumen/lumen.mjs']=join(lib,'lumen.mjs');
    for(const name of readdirSync(join(root,'src')).filter(name=>name.endsWith('.mjs')||name.endsWith('.js')))
      routes['/src/'+name]=join(root,'src',name);
    routes['/dist/direct.mjs']=directEntry(root);
    for(const [name,file] of siblingChunks(directEntry(root))){
      routes['/dist/'+name]=file;
      // The standalone iframe resolves worker URLs relative to /lumen/index.html.
      routes['/lumen/'+name]=file;
    }
  }
  return routes;
}
