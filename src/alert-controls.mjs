import {appendAlertRows} from './alert-list-view.mjs';
import {mountAlertControls as mount} from './alert-runtime.mjs';

// Standalone includes its dialogs in the document's single script.
export function mountAlertControls(options){return mount(options,appendAlertRows);}
