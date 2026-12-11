// Preserve selectors, public custom-property names and fallback capabilities.
// Only remove declarations superseded by the same selector in the same context.
const tokens=/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{}]/g;
function rules(text){
 const out=[];let depth=0,start=0,open;
 for(const token of text.matchAll(tokens)){if(token[0]==='{'){if(depth++===0)open=token.index;}else if(token[0]==='}'&&!--depth){out.push({head:text.slice(start,open).trim(),body:text.slice(open+1,token.index)});start=token.index+1;}}
 if(depth||text.slice(start).trim())throw Error('Unsupported CSS structure for deduplication');return out;
}
function declarations(text){
 const rows=[];let start=0,depth=0,quote=null;
 for(let i=0;i<=text.length;i++){const c=text[i];if(quote){if(c==='\\')i++;else if(c===quote)quote=null;continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='('||c==='[')depth++;if(c===')'||c===']')depth--;
  if((c===';'&&depth===0)||i===text.length){const raw=text.slice(start,i).trim();start=i+1;if(!raw)continue;const colon=raw.indexOf(':');if(colon<1){rows.push({raw});continue;}const property=raw.slice(0,colon).trim(),value=raw.slice(colon+1).trim();rows.push({raw,property,value:value.replace(/\s*!important\s*$/i,''),important:/!important\s*$/i.test(value)});}
 }return rows;
}
function certain(value,property){
 if(property.startsWith('--'))return true;
 if(/(?:dvh|dvw|svh|svw|lvh|lvw|env\(|color-mix\()/i.test(value))return false;
 // var() is accepted syntactically; failure at computed-value time does not
 // revive an earlier declaration. Literal keywords still need a property check.
 const unquoted=value.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,'');
 if(/var\(--/.test(unquoted)&&[...unquoted].filter(c=>c==='(').length===[...unquoted].filter(c=>c===')').length)return true;
 const keywords={display:'none block inline inline-block flex grid contents',position:'absolute relative fixed static sticky',visibility:'hidden visible collapse',overflow:'hidden visible clip auto scroll','overflow-x':'hidden visible clip auto scroll','overflow-y':'hidden visible clip auto scroll','box-sizing':'border-box content-box',cursor:'pointer default grab grabbing crosshair','white-space':'normal nowrap pre pre-wrap pre-line','text-align':'left right center start end','flex-direction':'row column row-reverse column-reverse','flex-wrap':'nowrap wrap wrap-reverse','align-items':'stretch start end center baseline','justify-content':'start end center space-between space-around space-evenly','font-weight':'normal bold','font-style':'normal italic'};
 if(keywords[property]?.split(' ').includes(value))return true;
 if(/^(?:color|background(?:-color)?|border-color|outline-color|fill|stroke)$/.test(property)&&/^(?:#[\da-f]{3,8}|transparent|currentColor|(?:rgba?|hsla?)\([^()]+\))$/i.test(value))return true;
 if(/^(?:opacity|z-index|order|font-weight|flex-grow|flex-shrink|line-height)$/.test(property)&&/^-?(?:\d*\.)?\d+$/.test(value))return true;
 if(/^(?:width|height|min-width|min-height|max-width|max-height|top|left|right|bottom|inset(?:-.+)?|margin(?:-.+)?|padding(?:-.+)?|gap|row-gap|column-gap|border(?:-.+)?-width|border-radius|font-size|letter-spacing)$/.test(property)){
  const words=value.trim().split(/\s+/);
  return words.every(word=>/^(?:-?(?:\d*\.)?\d+(?:px|em|rem|%)|0)$/.test(word)||(word==='auto'&&/^(?:width|height|inset|margin|top|left|right|bottom)/.test(property))||(word==='none'&&/^(?:max-width|max-height)$/.test(property)));
 }
 return false;
}
export function dedupeCSS(source){
 const clean=source.replace(tokens,t=>t.startsWith('/*')?'':t),contexts=new Map();let removed=0;
 function process(text,context=''){
  const nodes=rules(text);
  for(let i=nodes.length-1;i>=0;i--){const node=nodes[i];if(node.head.startsWith('@')){node.body=process(node.body,context+'|'+node.head);continue;}
   const selector=node.head.replace(/\[([\w-]+)=["']([\w-]+)["']\]/g,'[$1=$2]');
   const key=context+'|'+selector;let seen=contexts.get(key);if(!seen)contexts.set(key,seen=new Map());
   const rows=declarations(node.body);
   for(let j=rows.length-1;j>=0;j--){const row=rows[j];if(!row.property)continue;const winner=seen.get(row.property);
    if(winner&&(!row.important||winner.important)&&(winner.value===row.value||certain(winner.value,row.property))){rows[j]=null;removed++;}
    else if(!winner||(row.important&&!winner.important))seen.set(row.property,row);
   }
   // Keep empty selectors until workspace breakpoint discovery has run.
   node.body=rows.filter(Boolean).map(row=>row.raw).join(';');
  }
  return nodes.map(n=>n.head+'{'+n.body+'}').join('\n');
 }
 const css=process(clean);return {css,removed};
}
export function minifyMarkup(markup){
 // Whitespace between tags remains one space: inline text separation survives.
 // The workspace template has no pre/textarea/raw-text bodies at this stage.
 if(/<(?:pre|textarea|script|style)\b/i.test(markup))throw Error('Minify markup before injecting raw-text assets');
 return markup.replace(/<!--[^]*?-->/g,'').replace(/>\s+</g,'> <').replace(/<[^>]+>/g,tag=>tag.replace(/=\"([a-zA-Z0-9_.:#/-]+)\"(?=[\s>])/g,'=$1')).trim();
}
