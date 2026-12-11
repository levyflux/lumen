import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const pinned=process.env.LUMEN_BUILD_NODE_MODULES||fileURLToPath(new URL('../../../work/iteration-themes/pinned-build/node_modules',import.meta.url));
let esbuild;
try{esbuild=require('esbuild/lib/main.js');}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;esbuild=require(pinned+'/esbuild');}
export const build=options=>esbuild.build({...options,nodePaths:[...(options.nodePaths||[]),pinned]});
export const transform=esbuild.transform;
