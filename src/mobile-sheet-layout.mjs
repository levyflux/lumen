// Sheets can consume spare viewport space, never the first280px of price data.
// Integer CSS pixels prevent fractional clientHeight/volume feedback oscillation.
// Sub-panes retain the renderer's existing scroll/overflow behavior in short hosts.
export function mobileSheetLayout({viewport,available,top=8,priceHeight=0,reserve=0,extra=0,requested=0}){
 const minimum=280,base=Math.max(0,available+reserve),height=Math.max(0,Math.floor(Math.min(requested,viewport*.55,base-top-minimum-4)));
 return {height,extra:Math.max(0,Math.ceil(extra+minimum-priceHeight+height-reserve-1e-6))};
}
