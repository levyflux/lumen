import {directEntry,siblingChunks} from '../runtime-files.mjs';
// Run the same three-way workload in a new directory, keeping published data intact.
import {mkdir,mkdtemp,cp,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const parent=resolve(here,'..'),source=resolve(parent,'..');
const paired=process.argv[2]==='--cpu-pairs';
const run=await mkdtemp(join(parent,'local-direct-'));
await cp(join(here,'runner'),run,{recursive:true});
await mkdir(join(run,'direct-product'));
if(paired)await cp(join(here,'paired'),run,{recursive:true});
const assets={};
async function stageModule(name,module){
  const raw=await readFile(module);
  await writeFile(join(run,'direct-product',name),raw);
  assets['/lumen/'+name]={file:name,sha256:createHash('sha256').update(raw).digest('hex'),
    rawBytes:raw.length,gzipBytes:gzipSync(raw,{level:9}).length};
}
const candidate=directEntry(source);
await stageModule('direct.mjs',candidate);
for(const [name,file] of siblingChunks(candidate))await stageModule(name,file);
if(paired)await stageModule('prior.mjs',join(here,'reference-0.6.2-rc.2/direct.mjs'));
await writeFile(join(run,'direct-assets.json'),JSON.stringify({assets},null,2));
const env={...process.env,LUMEN_DIR:join(here,'reference-0.5.1'),BENCH_DEPS:parent,
  BENCH_CHROME:'chrome',BENCH_PREFIX:'',BENCH_TRIALS:paired?'12':'5',TRACE_TRIALS:'3',TRACE_OUT:join(run,'trace')};
const execute=(file,...args)=>execFileSync(process.execPath,[join(run,file),...args],{env,stdio:'inherit'});
console.log('Benchmark directory:',run);
execute('run.mjs');
if(paired){
  console.log('Adjacent 100k CPU pairs:',join(run,'raw.json'));
  process.exit(0);
}
execute('summarize.mjs',join(run,'raw.json'),join(run,'summary.json'),join(run,'summary.md'));
execute('trace/run-trace.mjs');
execute('trace/summarize-trace.mjs',join(run,'trace'));
