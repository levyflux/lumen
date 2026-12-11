import {css as widgetCSS} from '../dist/deferred-widget-css.mjs';
import {installWidgetStyles} from './widget-styles.mjs';
// Deferred DOM only. Original normalized fills, receipt URLs and log references
// are supplied by the marker layer and remain unchanged.
export function createWalletDetailUI({doc,events,detail,state,make,selectPoint,direction,action,dismiss,avatar,formatVolume,opts,positionDetail,tradeWalletKey,clearSelection,summarizeWalletEvent,walletPageSize}){
 if(typeof __DIRECT_ONLY__!=='undefined'&&__DIRECT_ONLY__)installWidgetStyles(events,widgetCSS);
  function showMembers(group, index = 0, returnTo) {
    delete detail.dataset.preview;
    const searchNode=detail.querySelector('.wallet-search');
    const keepSearch = state.memberListOpen && searchNode && searchNode===events.activeElement;
    const cursor = keepSearch ? events.activeElement.selectionStart : 0;
    const scroll = state.memberListOpen ? detail.querySelector('.wallet-members')?.scrollTop : 0;
    selectPoint(group,index);
    state.memberListOpen = true;
    const fills = group.trades;
    const heading = make('div','trade-detail-heading');
    const title = make('strong','wallet-list-title','关注钱包');
    title.tabIndex = -1;
    heading.append(title,direction(fills[0]),action('关闭','trade-dismiss',dismiss,'关闭成交详情'));
    const meta = make('div','wallet-count',group.members.size+' 个钱包 · '+fills.length+' 笔成交');
    const clock = new Date(fills[0].time).toISOString().slice(11,16);
    const extent = group.points.length===1 ? clock+' UTC' : group.points.length+' 根 K 线';
    meta.append(make('span','wallet-window',extent));
    const search = make('input','wallet-search');
    search.type = 'search';
    search.placeholder = '搜索钱包名称或地址';
    search.setAttribute('aria-label','搜索关注钱包');
    search.value = state.walletQuery;
    const rows = make('div','wallet-members');
    detail.replaceChildren(heading,meta,search,rows);
    detail.hidden = false;

    function listRows(restoreKey) {
      const needle = state.walletQuery.trim().toLowerCase();
      const fragment = doc.createDocumentFragment();
      let count = 0, restore;
      for (const [key,member] of group.members) {
        const trade = member.trade;
        if (needle && !trade.wallet.toLowerCase().includes(needle) && !trade.walletId.toLowerCase().includes(needle)) continue;
        if (++count>state.walletLimit) {
          const more = action('加载更多钱包','wallet-more',()=>{
            const offset=rows.scrollTop;
            state.walletLimit += walletPageSize;
            listRows();
            rows.scrollTop=offset;
            rows.querySelectorAll('.wallet-member')[count-1]?.focus({preventScroll:true});
          });
          fragment.append(more);
          break;
        }
        const row = make('button','wallet-member');
        row.type = 'button';
        const name = make('span','wallet-identity');
        name.append(make('strong','wallet-name',trade.wallet));
        if (trade.walletId) {
          const id=trade.walletId;
          const short=id.length>18 ? id.slice(0,8)+'…'+id.slice(-6) : id;
          name.append(make('small','wallet-id',short));
          row.title=id;
        }
        row.append(avatar(trade),name,make('span','wallet-fills',member.indices.length+' 笔'));
        row.onclick = () => showGroup(group,member.indices[0],'member');
        fragment.append(row);
        if(key===restoreKey)restore=row;
      }
      if(!count)fragment.append(make('p','wallet-empty','没有匹配的钱包'));
      rows.replaceChildren(fragment);
      if(restore)restore.focus({preventScroll:true});
    }
    search.oninput = () => {
      state.walletQuery=search.value;
      state.walletLimit=walletPageSize;
      listRows();
      rows.scrollTop=0;
      positionDetail();
    };
    listRows(returnTo);
    positionDetail();
    if(keepSearch) {
      search.focus({preventScroll:true});
      search.setSelectionRange(cursor,cursor);
    } else if(!returnTo&&events.activeElement===group.button)title.focus({preventScroll:true});
    if(scroll && !returnTo)rows.scrollTop=scroll;
  }

  function showGroup(group, index, focus) {
    delete detail.dataset.preview;
    const trade = group.trades[index];
    selectPoint(group,index);
    state.memberListOpen = false;
    const heading = make('div', 'trade-detail-heading');
    heading.append(avatar(trade), make('strong', 'trade-wallet', trade.wallet),direction(trade),
      action('关闭','trade-dismiss',dismiss,'关闭成交详情'));
    const fields = make('dl', 'trade-fields');
    const field = (label, value, tag, literal=true) => {
      const row = make('div', 'trade-field');
      const content = make('dd', 'trade-value');
      content.translate=!literal;
      if (tag) {
        const readable = value.replace('T',' ').replace(/(?:\.000)?Z$/, ' UTC');
        const time = make(tag, 'trade-time', readable);
        time.dateTime = value;
        content.append(time);
      } else {
        content.textContent = value;
      }
      row.append(make('dt', 'trade-label', label), content);
      fields.append(row);
    };
    field('成交时间', new Date(trade.time).toISOString(), 'time');
    field('成交价', opts.formatPrice(trade.price));
    if (trade.quantity !== null) field('数量', formatVolume(trade.quantity));
    if(trade.tx){field('链',trade.chain||'未指定',null,!!trade.chain);field('交易',trade.tx);}
    detail.replaceChildren(heading, fields);
    const footer=make('div','trade-detail-footer');
    if(trade.source){
      const etherscan=new URL(trade.source.url).hostname==='etherscan.io';
      const link=make('a','trade-source',etherscan?'Etherscan ↗':trade.source.label);
      link.href=trade.source.url;link.target='_blank';link.rel='noopener noreferrer';footer.append(link);
      const log=etherscan?trade.source.label.match(/Log\s+(\d+)/i):null;
      if(log){const event=make('a','trade-log','Log '+log[1]);event.href=trade.source.url;event.target='_blank';event.rel='noopener noreferrer';footer.append(event);}
    }
    detail.hidden=false;
    heading.querySelector('.trade-wallet').translate=false;
    const key=tradeWalletKey(trade);
    if(group.members.size){
      const back=action('钱包列表','wallet-back',()=>showMembers(group,index,key),'返回钱包列表');
      footer.append(back);
    }
    detail.append(footer);
    detail.append(action('在图上隐藏该地址','trade-hide-address',()=>{opts.visibility?.hide(trade);clearSelection();opts.onVisibilityChange?.();},'在图上隐藏该地址'));
    if(focus==='member')footer.querySelector('.wallet-back')?.focus({preventScroll:true});
    const indices = group.members.get(key).indices;
    const position = indices.indexOf(index);
    if (indices.length > 1) {
      const nav = make('div', 'trade-detail-nav');
      const previous = make('button', 'trade-step', '上一笔');
      const next = make('button', 'trade-step', '下一笔');
      previous.type = next.type = 'button';
      previous.setAttribute('aria-label', '查看上一笔成交');
      next.setAttribute('aria-label', '查看下一笔成交');
      previous.disabled = position === 0;
      next.disabled = position === indices.length - 1;
      previous.onclick = () => showGroup(group, indices[position-1], 'previous');
      next.onclick = () => showGroup(group, indices[position+1], 'next');
      nav.append(previous, make('span', 'trade-position', (position+1) + ' / ' + indices.length), next);
      detail.append(nav);
      if (focus==='previous' || focus==='next') {
        const same = focus === 'next' ? next : previous;
        (same.disabled ? (focus === 'next' ? previous : next) : same).focus();
      }
    }
    positionDetail();
  }

  function previewGroup(group){
    if(state.selection!==null||!group.trades.length)return;
    const shown=group.displayTrades||group.trades,trade=shown[0],summary=summarizeWalletEvent(shown);
    const heading=make('div','trade-detail-heading');
    heading.append(avatar(trade),make('strong','trade-wallet',group.overflow?group.members.size+' 个钱包':trade.wallet),direction(trade));
    heading.querySelector('.trade-wallet').translate=group.overflow;
    const value=make('p','trade-hover-value',(trade.side==='buy'?'买入 ':'卖出 ')+(summary.amount===null?'数量未提供':formatVolume(summary.amount))+' @ '+opts.formatPrice(summary.price));
    const count=make('small','trade-hover-count',summary.count+' 笔'+(summary.count>1?'同向成交合并':''));
    const time=make('time','trade-hover-time',new Date(summary.time).toISOString().slice(11,19)+' UTC');time.dateTime=new Date(summary.time).toISOString();
    const hint=make('small','trade-hover-hint',group.members.size>1?'点击查看钱包列表与回执':'点击查看地址成交与回执');
    detail.replaceChildren(heading,value,count,time,hint);detail.dataset.preview='true';detail.hidden=false;positionDetail(group.button);
  }

return {showMembers,showGroup,previewGroup};
}
