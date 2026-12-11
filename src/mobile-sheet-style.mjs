import {compactChecksCSS} from './compact-checks.mjs';
// Shared by shadow-root dialogs and the light-DOM backtest/trade sheet.
export const sheetRules=`
.lumen-mobile-sheet{scroll-padding-block:88px 32px!important;isolation:isolate}
.lumen-mobile-sheet .thumb-sheet-grip{display:flex!important;align-items:center!important;justify-content:center!important;position:sticky!important;top:0!important;z-index:30!important;flex:none!important;width:100%!important;height:44px!important;min-height:44px!important;max-height:44px!important;margin:0!important;padding:20px 0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:var(--panel,#101419)!important;color:var(--axis,#8b97a3)!important;cursor:ns-resize;touch-action:none;box-sizing:border-box!important;font-size:0!important}
.lumen-mobile-sheet .thumb-grabber{display:block;width:36px;height:4px;flex:none;border-radius:99px;background:currentColor;pointer-events:none}
.lumen-mobile-sheet .thumb-sheet-grip:focus-visible{outline:2px solid var(--accent)!important;outline-offset:-3px}
.lumen-mobile-sheet>header{position:sticky!important;top:44px!important;z-index:20!important;background:var(--panel)!important;box-sizing:border-box;min-height:44px;margin:0!important;gap:8px;flex:none}

.lumen-mobile-sheet label:has(>input[type=checkbox]),.lumen-mobile-sheet label:has(>input[type=radio]){display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start;gap:10px!important;min-height:44px!important;box-sizing:border-box;line-height:1.4;padding:4px 0;cursor:pointer}
.lumen-mobile-sheet summary{min-height:44px;box-sizing:border-box;padding:10px 4px;line-height:24px;font-weight:500}
.lumen-mobile-sheet button:not(.thumb-sheet-grip),.lumen-mobile-sheet select{min-height:44px!important}
.lumen-mobile-sheet fieldset{min-width:0}.lumen-mobile-sheet textarea{scroll-margin-block:88px 16px}
`;
export const mobileSheetCSS=compactChecksCSS+sheetRules;
