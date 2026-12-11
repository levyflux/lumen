// Give the visible workspace priority while guaranteeing eventual setup.
export function onWorkspaceIdle(win, run){
  if(win.requestIdleCallback){
    const id=win.requestIdleCallback(run,{timeout:250});
    return ()=>win.cancelIdleCallback(id);
  }
  const id=setTimeout(run,0);
  return ()=>clearTimeout(id);
}
