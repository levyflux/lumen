// Deliberately scoped above the legacy menu/button/summary selectors. The
// dialog's native top layer does not isolate inherited descendant CSS.
export const indicatorPickerCSS=`
#public-indicators .indicator-modal{box-sizing:border-box;margin:auto;width:min(760px,94vw);height:min(88dvh,800px);max-height:88dvh;padding:16px;overflow:hidden;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink);font:var(--type-legend)/1.5 var(--sans);box-shadow:0 12px 40px #0008}
#public-indicators .indicator-modal[open]{display:flex;flex-direction:column}
.indicator-modal::backdrop{background:#0009}
#public-indicators .indicator-fixed{flex:none;min-width:0;background:var(--panel)}
#public-indicators .indicator-modal header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;padding:0}
#public-indicators .indicator-modal header strong{font-size:var(--type-title)}
#public-indicators .indicator-modal button{box-sizing:border-box;position:static;width:auto;height:auto;min-height:30px;max-width:100%;margin:0;padding:6px 9px;border:0;border-radius:4px;background:transparent;color:var(--muted);font:inherit;line-height:1.5;white-space:normal;cursor:pointer}
#public-indicators .indicator-modal button:hover,#public-indicators .indicator-modal button[aria-selected=true],#public-indicators .indicator-modal button[aria-pressed=true]{background:var(--raised);color:var(--ink)}
#public-indicators .indicator-modal :focus-visible{outline:2px solid var(--accent);outline-offset:1px}
#public-indicators .indicator-modal input,#public-indicators .indicator-modal select{box-sizing:border-box;min-width:0;max-width:100%;height:auto;color:var(--ink);background:var(--raised);border:1px solid var(--line-strong,#ffffff57);padding:8px;border-radius:4px;font:inherit;line-height:1.5}
#public-indicators .indicator-modal input[type=search]{display:block;width:100%;margin:10px 0}
#public-indicators .indicator-tabs,#public-indicators .indicator-categories{display:flex;flex-wrap:wrap;gap:4px}
#public-indicators .indicator-categories{padding-bottom:10px}
#public-indicators .indicator-categories button{font-size:11px;min-height:28px;padding:4px 7px}
#public-indicators .indicator-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;padding:0 3px 4px 0}
#public-indicators .indicator-catalog{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:auto;align-content:start;align-items:stretch;gap:8px;max-height:none;overflow:visible}
#public-indicators .indicator-catalog [data-add-indicator]{display:grid;grid-template-rows:auto auto auto;align-content:start;justify-items:start;gap:5px;width:100%;height:auto;min-height:88px;padding:10px;text-align:left;border:0}
#public-indicators .indicator-modal .indicator-name{display:block;color:var(--ink);font-size:12px}
#public-indicators .indicator-modal small{position:static;display:block;min-width:0;color:var(--muted);font-size:11px;line-height:1.5}
#public-indicators .indicator-catalog [data-add-indicator]>*{max-width:100%;white-space:normal;overflow-wrap:anywhere}
#public-indicators .indicator-category-title{position:static;grid-column:1/-1;height:auto;min-height:0;margin:10px 0 0;padding:0;color:var(--muted);font:500 11px/1.5 var(--sans)}
#public-indicators .indicator-active{position:static;display:block;margin-top:16px;padding-top:12px;border-top:1px solid var(--line)}
#public-indicators .indicator-active>h3{margin:0 0 8px;font:500 13px/1.5 var(--sans);color:var(--ink)}
#public-indicators .indicator-instances{display:grid;gap:8px;max-height:none;overflow:visible;margin:0}
#public-indicators .indicator-instance{display:block;position:static;margin:0;padding:0;border-top:0}
#public-indicators .indicator-modal details>summary{display:list-item;position:static;height:auto;min-height:32px;padding:6px 8px;list-style:disclosure-closed inside;background:transparent;color:var(--ink);font:var(--type-legend)/1.5 var(--sans);cursor:pointer}
#public-indicators .indicator-modal details[open]>summary{list-style-type:disclosure-open;background:var(--raised)}
#public-indicators .indicator-modal details>summary:hover{background:var(--raised)}
#public-indicators .indicator-inputs{display:grid;gap:8px;padding:8px;color:var(--muted)}
#public-indicators .indicator-inputs label{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,160px);align-items:center;gap:10px;min-width:0}
#public-indicators .indicator-inputs input,#public-indicators .indicator-inputs select{width:100%;margin:0}
#public-indicators .legacy-study-controls{position:static;display:block;max-height:none;overflow:visible;margin-top:16px;padding-top:10px;border-top:1px solid var(--line)}
#public-indicators .indicator-modal .indicator-error{flex:none;max-height:70px;overflow:auto;margin:4px 0 0;color:var(--down);font:11px/1.5 var(--sans)}
#public-indicators .indicator-error:empty{display:none}
#public-indicators .indicator-empty{color:var(--muted);margin:0}
#public-indicators .indicator-choice{display:grid;grid-template-columns:minmax(0,1fr) 30px;align-items:start;border:1px solid var(--line);border-radius:4px;min-width:0}
#public-indicators .indicator-modal .indicator-star{padding:4px 0;min-width:28px;min-height:30px;width:28px;align-self:start;color:var(--muted)}
#public-indicators .indicator-modal .indicator-star[aria-pressed=true]{color:var(--accent)}
#public-indicators .indicator-views{display:flex;gap:4px;margin-bottom:6px}
#public-indicators .indicator-count{margin:0 0 6px;color:var(--muted);font:11px var(--sans);font-variant-numeric:tabular-nums}
#public-indicators [data-indicator-more]{display:block;margin:10px auto}
#public-indicators [data-indicator-more][hidden]{display:none!important}
@media(max-width:600px){
 #public-indicators .indicator-modal{width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;border-radius:0;margin:0;padding:14px}
 #public-indicators .indicator-catalog{grid-template-columns:minmax(0,1fr)}
 #public-indicators .indicator-modal button{min-height:36px}
 #public-indicators .indicator-inputs label{grid-template-columns:minmax(0,1fr) minmax(0,130px)}
}
`;
