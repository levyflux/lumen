// Serializable function used by both the readiness wait and timeout snapshot.
// Require a loaded portrait on a rendered spot marker, alongside both live plots and readouts.
export function captureReadiness(mode){
 const roots=['spot','perp'].map(id=>document.querySelector('#'+id+'>div')?.shadowRoot);
 const health=document.querySelector('#health');
 const portraits=roots[0]?.querySelectorAll('.trade-marker[data-placement="avatar"]:not([hidden]) > .trade-avatar > .trade-avatar-image')||[];
 const rendered=[...portraits].filter(img=>img.getBoundingClientRect().width>0);
 const loaded=rendered.find(img=>img.complete&&img.naturalWidth>0&&img.parentElement.classList.contains('has-image'));
 const image=loaded||rendered[0];
 const panes=[...(roots[1]?.querySelectorAll('[data-pane] .series-readout')||[])],bottoms=roots.map(r=>r?.querySelector('#plot-stack')?.dataset.plotBottom);
 const conditions={healthReady:health?.dataset.ready==='true',spotPlot:Number(bottoms[0])>0,perpPlot:Number(bottoms[1])>0,spotAvatarLoaded:!!loaded,perpReadoutCount:panes.length===2,perpReadout0HasDigits:/\d/.test(panes[0]?.textContent||''),perpReadout1HasDigits:/\d/.test(panes[1]?.textContent||'')};
 const ready=Object.values(conditions).every(Boolean);
 const snapshot={ready,conditions,unmet:Object.keys(conditions).filter(k=>!conditions[k]),health:health?.dataset.ready??null,status:document.querySelector('#sync-text')?.textContent??null,plots:bottoms.map((bottom,i)=>({market:['spot','perp'][i],root:!!roots[i],bottom:bottom??null,bars:roots[i]?.querySelector('#plot')?.lumenView?.count??null})),avatar:{exists:!!image,complete:image?.complete??null,naturalWidth:image?.naturalWidth??0,rendered:!!image?.getClientRects?.().length,parentHidden:image?.closest?.('button')?.hidden??null,placement:image?.closest?.('button')?.dataset.placement??null,source:image?.getAttribute('src')?.slice(0,100)??null},panes:panes.map(n=>({pane:n.closest('[data-pane]')?.dataset.pane,text:n.textContent}))};
 if(mode==='snapshot')return snapshot;globalThis.__lumenCaptureReadiness=snapshot;return ready;
}
