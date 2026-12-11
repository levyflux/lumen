// paste()/report screenshots end in report mode. Mobile deliberately hides the
// source pane there, so role-based reads/focus must first return to source mode.
// This helper has no Playwright import; the transition is unit-testable.
export async function sourceTextbox(editor,mobile){
 await editor.waitFor({state:'visible'});
 if(mobile)await editor.locator('.script-editor-tools').evaluate(details=>{details.open=false;});
 const input=editor.getByRole('textbox',{name:'Lumen Script 源码',exact:true});
 await input.waitFor({state:'visible'});
 return input;
}
