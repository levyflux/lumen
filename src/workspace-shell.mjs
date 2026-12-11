// Templates belong to a document. Clone a pristine fragment so controls, IDs,
// focus and listeners stay private to each shadow root. Host and workspace rules precede widget styles in their original order.
const templates = new WeakMap();

export function prepareWorkspaceShell(doc, hostCSS, markup) {
  let template = templates.get(doc);
  if (!template) {
    template = doc.createElement('template');
    if (!template.content) return null;
    // Shipped assets start with a large raw CSS block. Feed only the UI to
    // the HTML parser and give all panes one base stylesheet apiece.
    const close = markup.startsWith('<style>') ? markup.indexOf('</style>') : -1;
    template.innerHTML = close < 0 ? markup : markup.slice(close + 8);
    const hostStyle = doc.createElement('style');
    hostStyle.textContent = close < 0 ? hostCSS : hostCSS + '\n' + markup.slice(7, close);
    template.content.prepend(hostStyle);
    // These controls occupy the same slots in every embedded workspace.
    // Move them while inert so connecting a pane never lays out the old slots.
    const shell = template.content;
    const card = shell.querySelector?.('.appearance-card');
    if (card) card.append(shell.getElementById('mobile-tools'), shell.getElementById('panels'));
    templates.set(doc, template);
  }
  return template;
}

export function cloneWorkspaceShell(doc,hostCSS,markup){
  const template=prepareWorkspaceShell(doc,hostCSS,markup);
  return template?doc.importNode(template.content,true):null;
}

export function adoptPlotCanvas(root,canvas){
  const plot=root.getElementById('plot');
  // Preserve the backing store and let the workspace CSS size the plot.
  canvas.removeAttribute('style');
  for(const {name,value} of plot.attributes)canvas.setAttribute(name,value);
  delete canvas.lumenFoundationView;
  delete canvas.dataset.count;
  plot.replaceWith(canvas);
}
