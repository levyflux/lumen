import {readFile} from 'node:fs/promises';
// Registry fixtures are explicit; the interpreter has no auto-discovery/network.
export async function corpusOptions(row){return {libraries:await Promise.all((row.libraries||[]).map(async r=>({namespace:r.namespace,name:r.name,version:r.version,source:r.source??await readFile(new URL('./pine-corpus/'+r.file,import.meta.url),'utf8')})))};}
