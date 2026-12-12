// Turns raw Uniswap V2/V3-style Swap logs into Lumen candles and markers.
// Prices are per-swap execution prices: |quote amount| / |base amount|, with
// amounts from the pool's perspective. The pool paying out base is a buy.

export const SWAP_TOPICS = Object.freeze({
  v2: '0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822',
  v3: '0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67'
});

const words = data => {
  const hex = String(data).replace(/^0x/, '');
  if (hex.length % 64 || !/^[0-9a-f]*$/i.test(hex)) throw TypeError('Swap data must be whole 32-byte words');
  return Array.from({length: hex.length / 64}, (_, i) => BigInt('0x' + hex.slice(i * 64, i * 64 + 64)));
};
const signed = value => value >= 1n << 255n ? value - (1n << 256n) : value;
const abs = value => value < 0n ? -value : value;
const scaled = (value, decimals) => Number(value) / 10 ** decimals;
const hexNumber = value => typeof value === 'number' ? value : parseInt(value, 16);

/**
 * Decodes one Swap log. options: {base: 0|1 (token index priced), decimals0, decimals1}.
 * The version is read from topic0. Returns {time, price, amount, side, blockNumber, logIndex, tx}.
 */
export function decodeSwapLog(log, {base = 0, decimals0, decimals1} = {}) {
  if (base !== 0 && base !== 1) throw RangeError('base must be token index 0 or 1');
  if (!Number.isInteger(decimals0) || !Number.isInteger(decimals1)) throw TypeError('decimals0 and decimals1 are required');
  const topic = String(log.topics?.[0]).toLowerCase(), values = words(log.data);
  let amount0, amount1;
  if (topic === SWAP_TOPICS.v3) {
    if (values.length !== 5) throw TypeError('V3 Swap data has five words');
    amount0 = signed(values[0]); amount1 = signed(values[1]);
  } else if (topic === SWAP_TOPICS.v2) {
    if (values.length !== 4) throw TypeError('V2 Swap data has four words');
    const [in0, in1, out0, out1] = values;
    amount0 = in0 - out0; amount1 = in1 - out1;
  } else throw TypeError('Not a Uniswap V2 or V3 Swap log');
  const [baseRaw, quoteRaw] = base === 0 ? [amount0, amount1] : [amount1, amount0];
  const [baseDecimals, quoteDecimals] = base === 0 ? [decimals0, decimals1] : [decimals1, decimals0];
  if (!baseRaw || !quoteRaw || (baseRaw > 0n) === (quoteRaw > 0n)) throw RangeError('Swap has no two-sided execution price');
  const amount = scaled(abs(baseRaw), baseDecimals);
  return {
    time: log.blockTimestamp === undefined ? undefined : hexNumber(log.blockTimestamp) * 1000,
    price: scaled(abs(quoteRaw), quoteDecimals) / amount,
    amount,
    side: baseRaw < 0n ? 'buy' : 'sell',
    blockNumber: hexNumber(log.blockNumber),
    logIndex: hexNumber(log.logIndex),
    tx: log.transactionHash
  };
}

const order = (a, b) => a.time - b.time || a.blockNumber - b.blockNumber || a.logIndex - b.logIndex;

/**
 * Buckets decoded swaps into OHLCV candles. Volume is the base amount. Empty buckets stay empty.
 * minAmount (default 0) skips swaps smaller than that base amount; dust swaps carry rounded prices.
 */
export function swapsToCandles(swaps, intervalMs, {minAmount = 0} = {}) {
  if (!Number.isSafeInteger(intervalMs) || intervalMs <= 0) throw RangeError('intervalMs must be a positive integer');
  if (!(minAmount >= 0)) throw RangeError('minAmount must be zero or positive');
  const candles = [];
  for (const swap of [...swaps].sort(order)) {
    if (swap.amount < minAmount) continue;
    if (!Number.isFinite(swap.time)) throw TypeError('Each swap needs a time (block timestamp)');
    const time = Math.floor(swap.time / intervalMs) * intervalMs, last = candles.at(-1);
    if (last?.time === time) {
      last.high = Math.max(last.high, swap.price); last.low = Math.min(last.low, swap.price);
      last.close = swap.price; last.volume += swap.amount;
    } else candles.push({time, open: swap.price, high: swap.price, low: swap.price, close: swap.price, volume: swap.amount});
  }
  return candles;
}

/** Plugin markers for swaps whose base amount is at least minAmount. */
export function swapMarkers(swaps, {minAmount, buyColor = '#22ab94', sellColor = '#f23645', format = n => n.toLocaleString('en-US', {maximumFractionDigits: 2})} = {}) {
  if (!(minAmount > 0)) throw RangeError('minAmount must be positive');
  return [...swaps].sort(order).filter(swap => swap.amount >= minAmount).map(swap => ({
    time: swap.time, price: swap.price, color: swap.side === 'buy' ? buyColor : sellColor,
    label: (swap.side === 'buy' ? 'B ' : 'S ') + format(swap.amount)
  }));
}
