// Keep interface preferences independent of the chart's market, view and drawing state.
function mountWorkspaceAppearance(redraw,{root,body,appearanceSize}) {
  const themeMenu = root.getElementById('theme');
  const styleControl = root.getElementById('style-preference');
  const schemeControl = root.getElementById('theme-scheme');
  const panel = root.getElementById('research-panel');
  const panelToggle = root.getElementById('panels');
  const panelClose = root.getElementById('panel-close');
  const toolsToggle = root.getElementById('mobile-tools');
  const tools = root.getElementById('chart-tools');
  const rail = root.getElementById('tool-rail');
  const canvas = root.getElementById('plot');
  const sizes=appearanceSize || {
    desktop:matchMedia('(min-width: 851px)'),
    mobile:matchMedia('(max-width: 700px)')
  };
  const {desktop,mobile}=sizes;
  const wide = !body.classList.contains('embedded') && matchMedia('(min-width: 1240px)');
  const themes = {a: 'dark', b: 'light', c: 'dark'};
  const schemes = new Set(['default', 'dark', 'light']);
  const preferenceKey = 'lumen.workspace-appearance.v1';

  let store;
  try { store = JSON.parse(localStorage.getItem(preferenceKey)); } catch {}
  let activeTheme = Object.hasOwn(themes, store?.theme) ? store.theme : 'a';
  let scheme = schemes.has(store?.scheme) ? store.scheme : 'default';
  const sideByTheme = {};
  for (const theme of Object.keys(themes)) {
    if (typeof store?.sideByTheme?.[theme] === 'boolean') sideByTheme[theme] = store.sideByTheme[theme];
  }

  function persist() {
    try { localStorage.setItem(preferenceKey, JSON.stringify({theme: activeTheme, scheme, sideByTheme, colors: body.dataset.colors, minimal:body.classList.contains('minimal')})); } catch {}
  }

  function syncPanel() {
    const defaultOpen = !!wide && (activeTheme === 'b' && desktop.matches || activeTheme === 'a' && wide.matches);
    const open = sideByTheme[activeTheme] ?? defaultOpen;
    body.classList.toggle('panels-open', open);
    panel.hidden = !open;
    panelToggle.setAttribute('aria-expanded', String(open));
    panelToggle.setAttribute('aria-pressed', String(open));
  }

  function syncAppearance() {
    const actualScheme = scheme === 'default' ? themes[activeTheme] : scheme;
    body.dataset.theme = activeTheme;
    body.dataset.scheme = actualScheme;
    // Retained for existing canvas and drawing consumers during appearance changes.
    body.classList.toggle('light', actualScheme === 'light');
    styleControl.querySelector(`[value="${activeTheme}"]`).checked = true;
    schemeControl.value = scheme;
    syncPanel();
    redraw();
  }

  styleControl.addEventListener('change', event => {
    const {value} = event.target;
    if (!Object.hasOwn(themes, value)) return;
    activeTheme = value;
    persist();
    syncAppearance();
  });
  schemeControl.addEventListener('change', () => {
    scheme = schemes.has(schemeControl.value) ? schemeControl.value : 'default';
    persist();
    syncAppearance();
  });

  const sheet=root.getElementById('mobile-sheet');
  let cleanupMobile=()=>{};
  let sheetReady;
  if(body.classList.contains('embedded')){
    const card=themeMenu.querySelector('.appearance-card');
    if(toolsToggle.parentNode!==card||panelToggle.parentNode!==card)card.append(toolsToggle,panelToggle);
    const screen=body.ownerDocument.defaultView.matchMedia('(max-width: 800px)');
    let arrange,closed=false;
    function screenChanged(){
      body.dataset.mobile=String(screen.matches);
      if(arrange){arrange();return;}
      if(!screen.matches||sheetReady)return;
      const args={root,themeMenu,tools,card,sheet,screen};
      if(!__DIRECT_ONLY__){arrange=mountAppearanceSheet(args);return;}
      sheetReady=import('./appearance-sheet.mjs').then(({mountAppearanceSheet})=>{
        if(!closed&&screen.matches){arrange=mountAppearanceSheet(args);redraw();}
      }).finally(()=>{sheetReady=undefined;});
      sheetReady.catch(()=>{});
    }
    screenChanged();screen.addEventListener('change',screenChanged);
    themeMenu.addEventListener('toggle',()=>{if(themeMenu.open&&!arrange)screenChanged();});
    cleanupMobile=()=>{closed=true;screen.removeEventListener('change',screenChanged);};
  }
  const minimal=root.getElementById('minimal-mode');
  minimal.checked=store?.minimal===true;
  body.classList.toggle('minimal',minimal.checked);
  minimal.onchange=()=>{body.classList.toggle('minimal',minimal.checked);persist();redraw();};
  const info=root.getElementById('info');
  const toggleLegend=()=>{const expanded=body.classList.toggle('legend-expanded');info.setAttribute('aria-expanded',String(expanded));};
  info.onclick=toggleLegend;
  info.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleLegend();}};
  root.getElementById('menu-close').onclick=()=>{themeMenu.open=false;if(sheet.open)sheet.close();themeMenu.querySelector('summary').focus({preventScroll:true});};
  const palette=root.getElementById('color-palette');
  palette.value=store?.colors==='accessible'?'accessible':'default';
  body.dataset.colors=palette.value;
  palette.onchange=()=>{body.dataset.colors=palette.value;persist();redraw();};

  function setTools(open, focus = false) {
    toolsToggle.setAttribute('aria-expanded', String(open));
    body.classList.toggle('mobile-tools-open', open);
    if (open && focus) tools.querySelector('button[aria-pressed="true"]')?.focus();
  }

  function setPanel(open) {
    sideByTheme[activeTheme] = open;
    persist();
    syncPanel();
    redraw();
  }

  panelToggle.addEventListener('click', () => {
    const open = panel.hidden;
    if(sheet.open)sheet.close();
    if (open) setTools(false);
    setPanel(open);
    if (open && !desktop.matches) panelClose.focus();
  });
  panelClose.addEventListener('click', () => {
    setPanel(false);
    panelToggle.focus();
  });
  toolsToggle.addEventListener('click', () => {
    const open = toolsToggle.getAttribute('aria-expanded') !== 'true';
    if(sheet.open)sheet.close();
    setTools(open, true);
  });
  rail.addEventListener('click', event => {
    if (mobile.matches && event.target.closest('button')) {
      setTools(false);
      canvas.focus({preventScroll: true});
    }
  });

  const popovers = [...root.querySelectorAll('.popover')];
  for (const menu of popovers) {
    menu.querySelector('summary').addEventListener('click', () => {
      if (menu.open) return;
      for (const other of popovers) if(other!==menu&&!other.contains(menu)&&!menu.contains(other)&&!(other===themeMenu&&sheet.contains(menu)))other.open=false;
      setTools(false);
    });
  }
  root.addEventListener('pointerdown', event => {
    for (const menu of popovers) if(menu.open&&!menu.contains(event.target)&&!(menu===themeMenu&&sheet.open&&sheet.contains(event.target)))menu.open=false;
    if (!toolsToggle.contains(event.target) && !tools.contains(event.target)) setTools(false);
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const openMenu = popovers.find(menu => menu.open);
    if (openMenu) {
      openMenu.open = false;
      openMenu.querySelector('summary').focus();
    } else if (toolsToggle.getAttribute('aria-expanded') === 'true') {
      setTools(false);
      toolsToggle.focus();
    } else if (!desktop.matches && panel.contains(root.activeElement) && !panel.hidden) {
      setPanel(false);
      panelToggle.focus();
    } else {
      return;
    }
    event.preventDefault();
  });
  function closeOutside(event) {
    if(event.composedPath().includes(body))return;
    for(const menu of popovers)if(menu.open)menu.open=false;
    if(toolsToggle.getAttribute('aria-expanded')==='true')setTools(false);
  }
  if(root!==document)body.ownerDocument.addEventListener('pointerdown',closeOutside);
  const onDesktop=()=>{syncPanel();redraw();};
  const onMobile=()=>setTools(false);
  if(wide)wide.addEventListener('change',onDesktop);
  desktop.addEventListener('change',onDesktop);
  mobile.addEventListener('change',onMobile);
  syncAppearance();
  return {get ready(){return sheetReady;},destroy(){
    cleanupMobile();
    if(root!==document)body.ownerDocument.removeEventListener('pointerdown',closeOutside);
    if(wide)wide.removeEventListener('change',onDesktop);
    desktop.removeEventListener('change',onDesktop);
    mobile.removeEventListener('change',onMobile);
  }};
}
