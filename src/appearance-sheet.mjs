export function mountAppearanceSheet({root,themeMenu,tools,card,sheet,screen}){
  const docElement=(tag,className)=>Object.assign(tools.ownerDocument.createElement(tag),{className});
  const toolsSlot=docElement('div','drawing-tools-slot');toolsSlot.hidden=true;tools.before(toolsSlot);
  // One menu owns the mobile sheet; desktop still exposes the indicator picker.
  const indicator=root.querySelector('.indicator-menu');
  const indicatorSlot=docElement('div','mobile-indicator-slot');
  indicator.before(indicatorSlot);
  const latest=root.getElementById('latest'),latestSlot=docElement('div','mobile-latest-slot');
  latest.before(latestSlot);
  latest.addEventListener('click',()=>{if(sheet.open)sheet.close();});
  function arrange(){
    if(sheet.open)sheet.close();
    if(screen.matches){sheet.append(card);card.append(indicator,latest,tools);}else{themeMenu.append(card);indicatorSlot.after(indicator);latestSlot.after(latest);toolsSlot.after(tools);}
    themeMenu.open=false;
  }
  themeMenu.addEventListener('toggle',()=>{
    if(screen.matches&&themeMenu.open&&!sheet.open)sheet.showModal();
    else if(!themeMenu.open&&sheet.open)sheet.close();
  });
  sheet.addEventListener('close',()=>{themeMenu.open=false;const active=root.activeElement||tools.ownerDocument.activeElement;if(!active||active===tools.ownerDocument.body||sheet.contains(active))themeMenu.querySelector('summary').focus({preventScroll:true});});
  sheet.addEventListener('click',event=>{if(event.target===sheet)sheet.close();});
  const opening=themeMenu.open;arrange();
  if(opening&&screen.matches){themeMenu.open=true;if(!sheet.open)sheet.showModal();}
  return arrange;
}
