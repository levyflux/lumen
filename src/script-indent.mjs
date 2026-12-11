// Only function bodies use indentation. Controls inside them retain braces.
// Synthetic braces retain original line/column offsets for editor diagnostics.
export function functionIndent(tokens,source,error){
 const lines=source.split('\n'),out=[];let active=null,braceDepth=0;
 const synthetic=(value,at,kind='op')=>({kind,value,start:at.start,end:at.start,line:at.line,col:at.col});
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i],first=t.kind!=='nl'&&(i===0||tokens[i-1].kind==='nl');
  if(active&&first){
   if(t.kind==='eof'||t.col<=active.col&&braceDepth===0){out.push(synthetic('}',t),synthetic('\n',t,'nl'));active=null;}
   else{const lead=lines[t.line-1]?.match(/^[ \t]*/)?.[0]||'';if(lead.includes('\t')||t.col<active.base||(t.col-1)%4!==0||braceDepth===0&&t.col!==active.base)error('INDENT','Use 4-space function indentation; tabs/misaligned blocks are forbidden',t);}
  }
  out.push(t);if(active&&t.kind==='op'){if(t.value==='{')braceDepth++;if(t.value==='}')braceDepth--;}
  if(t.kind==='op'&&t.value==='=>'&&tokens[i+1]?.kind==='nl'){
   if(active)error('FUNCTION','Nested function declarations are forbidden',t);
   let j=i+1;while(tokens[j]?.kind==='nl')j++;const next=tokens[j],lineStart=tokens.slice(0,i+1).findLastIndex(n=>n.kind==='nl')+1,col=tokens[lineStart].col;
   const lead=lines[next?.line-1]?.match(/^[ \t]*/)?.[0]||'';
   if(!next||next.kind==='eof'||next.col!==col+4||lead.includes('\t'))error('INDENT','Expected a function body indented by 4 spaces',next||t);
   out.push(synthetic('{',t));active={col,base:col+4};braceDepth=0;
  }
 }
 if(active){const t=tokens.at(-1);out.splice(out.length-1,0,synthetic('}',t),synthetic('\n',t,'nl'));}
 return out;
}
