import {css} from '../dist/deferred-widget-css.mjs';
// Called by already-lazy widget owners, never by first chart paint.
export function installWidgetStyles(root,rules=css){if(!root||root.querySelector('.lumen-widget-css'))return;const doc=root.ownerDocument||root,style=doc.createElement('style');style.className='lumen-widget-css';style.textContent=rules;root.append(style);}
