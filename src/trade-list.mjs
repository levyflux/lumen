export function fillTradeList(list,rows,formatPrice,select){
    for(const t of rows.slice(-5).reverse()){
      const btn=list.ownerDocument.createElement('button');btn.className='trade-row';
      const badge=list.ownerDocument.createElement('b'),name=list.ownerDocument.createElement('span'),price=list.ownerDocument.createElement('strong');
      badge.className=t.side==='buy'?'rise':'fall';badge.textContent=t.side==='buy'?'买':'卖';name.textContent=t.wallet;
      const at=list.ownerDocument.createElement('small');at.textContent=new Date(t.time).toISOString().slice(11,19)+' UTC';name.append(at);
      price.textContent=formatPrice(t.price);btn.append(badge,name,price);
      btn.onclick=()=>select(t,badge.textContent);
      list.append(btn);
    }
}
