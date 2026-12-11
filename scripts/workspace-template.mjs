const blockToken=/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{}]/g;
// These selectors identify the CSS rules that also control appearance behavior.
// A change to either rule fails the build until the new UI policy is explicit.
const appearanceSelectors={panel:'#research-panel',tools:'#mobile-tools'};

function mediaBranch(query,contents,layout){
  if(query==='(hover: none)'||query==='(prefers-reduced-motion: reduce)')return '@media '+query;
  const match=query.match(/^\(\s*max-(width|height)\s*:\s*(\d+(?:\.\d+)?)px\s*\)$/);
  if(!match)throw new Error(`Unhandled workspace media rule: ${query}`);
  const [,axis,value]=match;
  const max=Number(value), token=`${axis}-${String(max).replace('.', '_')}`;
  layout.breakpoints.set(token,{axis,max,token});
  if(axis==='width'){
    const rules=contents.replace(/\/\*[\s\S]*?\*\//g,'');
    for(const [name,selector] of Object.entries(appearanceSelectors)){
      const hasRule=new RegExp(`(?:^|[{}])\\s*${selector}\\s*\\{`).test(rules);
      if(!hasRule)continue;
      if(layout.appearance[name]&&layout.appearance[name]!==token){
        throw new Error(`Conflicting workspace appearance breakpoint: ${name}`);
      }
      layout.appearance[name]=token;
    }
  }
  return `:host([data-layout~="${token}"])`;
}
function transformRules(css,layout){
  let start=0,open=0,depth=0,result='';
  for(const token of css.matchAll(blockToken)){
    const char=token[0], at=token.index;
    if(char==='{'){
      if(depth++===0)open=at;
    }else if(char==='}'&&--depth===0){
      const before=css.slice(start,open);
      const comments=before.match(/^(?:\s|\/\*[\s\S]*?\*\/)*/)[0];
      const selector=before.slice(comments.length).trim();
      const contents=css.slice(open+1,at);
      result+=comments;
      if(selector.startsWith('@media ')){
        for(const query of selector.slice(7).split(',').map(part=>part.trim())){
          const wrapper=mediaBranch(query,contents,layout);
          result+=`${wrapper}{${transformRules(contents,layout)}}`;
        }
      }else if(selector.startsWith('@keyframes ')){
        result+=selector+'{'+contents+'}';
      }else if(selector.startsWith('@')){
        throw new Error(`Unhandled workspace CSS rule: ${selector}`);
      }else{
        const localized=selector
          .replace(/:root\b/g,'.lumen-workspace')
          .replace(/(^|,\s*)html(?=[ :.#\[>+~]|$)/g,'$1:host')
          .replace(/(^|,\s*)body(?=[ :.#\[>+~]|$)/g,'$1.lumen-workspace');
        const dimensions=contents.replace(/(\d+(?:\.\d+)?)d?vw\b/g,(_,value)=>'calc(var(--lumen-width, 0px) * '+Number(value)/100+')')
          .replace(/(\d+(?:\.\d+)?)d?vh\b/g,(_,value)=>'calc(var(--lumen-height, 0px) * '+Number(value)/100+')');
        result+=`${localized}{${dimensions}}`;
      }
      start=at+1;
    }
  }
  if(depth!==0||css.slice(start).replace(/\/\*[\s\S]*?\*\//g,'').trim()){
    throw new Error('Workspace CSS has an incomplete or unsupported rule');
  }
  return result+css.slice(start);
}

export function isolateWorkspaceCSS(css){
  const hostCSS=`:host {
    display:block;
    position:relative;
    inline-size:100%;
    min-inline-size:0;
    min-block-size:0;
    box-sizing:border-box;
    padding:0;
    border:0;
    contain:size layout style;
  }`;
  const reset=`.lumen-workspace {
    all:initial;
    direction:ltr;
    unicode-bidi:isolate;
    display:block;
    position:relative;
  }`;
  const layout={breakpoints:new Map(),appearance:{}};
  const isolated=reset+transformRules(css,layout);
  for(const name of Object.keys(appearanceSelectors)){
    if(!layout.appearance[name])throw new Error(`Missing workspace appearance breakpoint: ${name}`);
  }
  return {hostCSS,css:isolated,layout:{breakpoints:[...layout.breakpoints.values()],appearance:layout.appearance}};
}

export function workspaceMarkup(page){
  const body=page.match(/<body\b([^>]*)>([\s\S]*?)<\/body\s*>/i);
  if(!body)throw new Error('Workspace template has no body');
  const shell=body[1].replace(/\bclass="([^"]*)"/, 'class="lumen-workspace $1"');
  if(!shell.includes('lumen-workspace'))throw new Error('Workspace body class is required');
  const content=body[2].replace(/<script>\s*\/\*APP\*\/\s*<\/script>/,'');
  if(/<script\b/i.test(content))throw new Error('Workspace template must contain no executable scripts');
  return `<div lang="zh-CN"${shell}>${content}</div>`;
}

