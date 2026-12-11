import {compileScript,diagnostics,ScriptError} from './script-language.mjs';
// Native scripts do not fetch the compatibility analyzer/runtime.
export const isPineInput=source=>typeof source==='string'&&!/^\s*\/\/@version=lumen1\b/.test(source)&&(/\/\/@version\s*=\s*[456]\b/.test(source)||/^\s*(?:indicator|strategy|library|study)\s*\(/m.test(source));
export async function compileUserScript(source,options){return isPineInput(source)?(await import('./pine-compat.mjs')).compilePine(source,options):compileScript(source);}
export async function analyzeScript(source,options){if(/^\s*import\s/m.test(source)&&options?.libraryScope){const {createLocalLibraries}=await import('./pine-libraries.mjs');options={libraries:createLocalLibraries({storage:options.libraryStorage,scope:()=>options.libraryScope}).list()};}if(isPineInput(source))return (await import('./pine-compat.mjs')).analyzePine(source,options);const result=diagnostics(source);return {mode:'lumen',supported:result.ok,partial:false,canRun:result.ok,unsupported:result.diagnostics.map(d=>({...d,severity:'error',snippet:typeof source==='string'?source.split('\n')[d.line-1]||'':'',suggestion:'Use the documented Lumen subset.'})),infos:[]};}
export async function compileUserDiagnostics(source,options){try{const p=await compileUserScript(source,options);return {ok:true,diagnostics:[],name:p.name,overlay:p.overlay,plots:p.library?0:p.plots.length,report:p.compatReport,library:p.library};}catch(e){return {ok:false,diagnostics:[e instanceof ScriptError?e.diagnostic():{code:'COMPILE',message:'Invalid script',line:1,col:1}],report:isPineInput(source)?await analyzeScript(source,options):undefined};}}

// Read-only analysis must not load/restore chart script instances. Only explicit
// import statements read the local registry when the chart API is still lazy.
export function analyze(source,api,{storage,scope}){return api?api.analyze(source):analyzeScript(source,{libraryStorage:storage,libraryScope:scope()});}
