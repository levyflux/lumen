const epoch = 1_760_000_040_000;
const round = value => Math.round(value * 100) / 100;
const formatNormal = new Intl.NumberFormat('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
const format = value => value !== 0 && Math.abs(value) < 1 ? Number(value.toPrecision(5)).toString() : formatNormal.format(value);

export function fixture(count, includeFeed = false) {
  let state = 0x4d724971, close = 100;
  const rnd = () => ((state = (Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  const rows = Array.from({length:count}, (_,index) => {
    const open = close;
    close = round(open + (rnd() - .49) * 1.3);
    return {time:epoch+index*60_000,open,high:round(Math.max(open,close)+.05+rnd()),
      low:round(Math.min(open,close)-.05-rnd()),close,volume:1+Math.floor(rnd()*499)};
  });
  if (includeFeed) {
    const initial = rows.at(-1);
    for (let sequence=1;sequence<=36;sequence++) {
      const price = round(initial.close + sequence * .07);
      const time = initial.time + Math.floor(sequence / 3) * 60_000;
      const candle = {time,open:initial.open,high:round(Math.max(initial.open,price)+.26),
        low:round(Math.min(initial.open,price)-.34),close:price,volume:initial.volume+sequence};
      if (rows.at(-1).time === time) rows[rows.length - 1] = candle;
      else rows.push(candle);
    }
  }
  return rows;
}

function smooth(values, length, alpha) {
  let seed = 0, found = 0, current = NaN;
  return values.map(value => {
    if (!Number.isFinite(value)) return NaN;
    if (found < length) {
      seed += value;
      if (++found === length) current = seed / length;
    } else current += alpha * (value - current);
    return current;
  });
}
const ema = (values, length) => smooth(values,length,2/(length+1));
const wilder = (values,length) => smooth(values,length,1/length);

export function expectedStudies(rows) {
  const closes = rows.map(bar => bar.close);
  const changes = rows.map((bar,i) => i===0 ? NaN : bar.close-rows[i-1].close);
  const ema20 = ema(closes,20).at(-1);
  const gains = wilder(changes.map(x=>Math.max(0,x)),14).at(-1);
  const losses = wilder(changes.map(x=>Math.max(0,-x)),14).at(-1);
  const rsi = losses===0 ? (gains===0 ? 50 : 100) : 100-100/(1+gains/losses);
  const fast = ema(closes,12), slow = ema(closes,26);
  const differences = fast.map((current,i)=>current-slow[i]);
  const dif = differences.at(-1), dea = ema(differences,9).at(-1);
  const k = [];
  for (let i=rows.length-3;i<rows.length;i++) {
    const window = rows.slice(i-13,i+1);
    const high = Math.max(...window.map(bar=>bar.high));
    const low = Math.min(...window.map(bar=>bar.low));
    k.push(high===low ? 50 : 100*(rows[i].close-low)/(high-low));
  }
  const d = k.reduce((sum,value)=>sum+value,0)/3;
  const ranges = rows.map((bar,i) => {
    const previous = i===0 ? bar.close : rows[i-1].close;
    return Math.max(bar.high-bar.low,Math.abs(bar.high-previous),Math.abs(bar.low-previous));
  });
  const atr = wilder(ranges,14).at(-1);
  const obv = rows.reduce((sum,bar,i)=>sum+(i===0?0:Math.sign(changes[i])*bar.volume),0);
  return {
    EMA_PANE: format(ema20) + ' · 主图单位',
    RSI: format(rsi),
    MACD: 'DIF ' + format(dif) + '  DEA ' + format(dea) + '  柱 ' + format(dif-dea),
    STOCH: 'K ' + format(k.at(-1)) + '  D ' + format(d),
    ATR: format(atr),
    OBV: format(obv),
  };
}
