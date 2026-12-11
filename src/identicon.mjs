// Full-address hashing plus avalanche mixing avoids shared prefixes producing
// similar portraits. Internal foreground/background contrast works on either theme.
export function identiconData(identity){
 let seed=2166136261;
 for(const c of String(identity)){seed=Math.imul(seed^c.codePointAt(0),16777619)>>>0;}
 seed^=seed>>>16;seed=Math.imul(seed,0x7feb352d);seed^=seed>>>15;seed=Math.imul(seed,0x846ca68b);seed=(seed^(seed>>>16))>>>0;
 const hue=seed%360,stops=[`hsl(${hue} 68% 58%)`,`hsl(${(hue+38)%360} 62% 38%)`,`hsl(${(hue+85)%360} 58% 22%)`];
 return {seed,hue,foreground:stops[0],background:stops[2],stops};
}
export function paintIdenticon(canvas,identity){
 const {stops,seed}=identiconData(identity),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,g=ctx.createLinearGradient(0,0,w,h);stops.forEach((ink,i)=>g.addColorStop(i/2,ink));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffffff18';ctx.beginPath();ctx.arc(w*(.25+(seed%25)/100),h*.3,w*.25,0,Math.PI*2);ctx.fill();return canvas;
}
