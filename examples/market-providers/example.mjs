import Lumen from '../../lib/lumen.mjs';
import {mountMarketProviders,parseMarketImport} from '../../lib/market-providers.mjs';
import {createImportFeed} from '../../src/market-providers/import.mjs';
const record=await(await fetch('../demo/data/candles.json')).json();
const imported=await parseMarketImport(JSON.stringify(record.bars),{format:'json',symbol:'LOCAL · recorded ETH',assetClass:'crypto',interval:'1m'});
const chart=new Lumen.Chart(document.getElementById('chart'),{height:'100%',datafeed:createImportFeed(imported),history:{from:record.bars[0].time,to:record.bars.at(-1).time,limit:record.bars.length},interval:'1m',initialPanes:[],effects:false,animations:false,drawingScope:'market-provider-example'});
window.chart=chart;await chart.ready;chart.setVisibleRange({bars:60});const dock=document.getElementById('provider-dock'),layout=document.getElementById('provider-workspace');
let opened=false;
const ui=await mountMarketProviders({chart,container:dock,header:document.getElementById('provider-badge'),onLayout(open){
 // Measure the closed chart once per opening, not from a ResizeObserver feedback
 // loop. Reserve only space beyond the current chrome + first280px of price data.
 if(open&&!opened&&innerWidth<=768){const v=chart.element.shadowRoot.querySelector('#plot').lumenView,cell=document.getElementById('chart-cell'),chrome=v?cell.clientHeight-(v.bottom-v.top):180;const budget=Math.max(0,Math.floor(Math.min(innerHeight*.45,layout.clientHeight-280-chrome-4)));dock.style.setProperty('--provider-sheet-budget',budget+'px');}
 dock.hidden=!open;layout.dataset.open=String(open);opened=open;
}});
const {bindLanguage}=await import('../../src/ui-i18n.mjs');
const caption=document.querySelector('.provider-top'),title=document.title;
bindLanguage(caption,translate=>{document.documentElement.lang=caption.lang;document.title=translate(title);},{region:true});
window.marketProvidersUI=ui;document.getElementById('providers-open').onclick=()=>ui.open();document.body.dataset.ready='true';
