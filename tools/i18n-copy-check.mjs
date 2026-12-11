// Technical vocabulary in authored Chinese UI. Host strings are excluded by role
// at the call site; a Latin sentence is never exempt just for containing a ticker.
// DIF and DEA label the MACD difference and signal lines in Chinese charts.
const terminology=new Set(('Lumen Script Pine TradingView WebSocket ETF WS ET CORS IANA TXT localStorage key Webhook URL HTF if else for while KB API JSON CSV MiB UTC USD USDC BTC ETH SOL USDT OHLC OHLCV O H L C V K SL TP MA EMA SMA RSI MACD DIF DEA BOLL STOCH ATR OBV ROC ADX MFI CCI WR VWAP STOCHRSI SUPER DONCH KELT Supertrend Stoch Williams Wilder Bands Bollinger Heikin Ashi Vol Volume MA VWMA DEMA TEMA KAMA ALMA HMA WMA SAR RGB UTC VPVR AVWAP RSI SMMA HL2 HLC3 RMS SMA5 SMA34 EMA5 EMA34 Ehlers Pearson Spearman Volume Force Awesome Oscillator Relative Vigor n t DI NVI PVI XABCD ABCD Cypher Ctrl Cmd Esc Escape Shift Enter Alt Delete End Home Tab F W T H R L A B S F Z X D M G m h d s px bars SIGMA Sigma').split(' '));
// Vortex lines (VI±), Accelerator Oscillator (AC), Klinger Oscillator (KO),
// BBTrend, the Ichimoku short name, TRIX and pivot resistance/support levels.
for(const term of 'VI AC KO BBTrend Ichimoku TRIX R1 R2 R3 R4 R5 S1 S2 S3 S4 S5'.split(' '))terminology.add(term);

// Some built-ins use English names for individual series. Accept the exact
// registered option and caption together, never the words in unrelated UI.
const namedOutputs={
 ELDER:['Bull','Bear'], FISHER:['Fisher','Signal'], PPO:['Signal'], RVI:['Signal'],
 KST:['Signal'], SMI:['Signal'], PMO:['Signal'], KLINGER:['Signal'], PVO:['Signal','Histogram'],
 AROON:['Aroon Up','Aroon Down'], ALLIGATOR:['Jaw','Teeth','Lips'],
 CKSTOP:['Short stop','Long stop'], CHANDELIER:['Long exit','Short exit'],
 FRACTALS:['High','Low']
};
export function registeredAlertCaptions(definitions){
 const captions=new Map();
 for(const def of definitions)for(const output of def.outputs){
  if(namedOutputs[def.id]?.includes(output.label))
   captions.set(def.id+':'+output.key,def.name+' · '+output.label);
 }
 return captions;
}
export function leakedCopy(text,locale,{known=[],registeredCaption}={}){
 if(locale==='en')return /\p{Script=Han}/u.test(text)?[text]:[];
 if(text===registeredCaption)return [];
 // Full, registered indicator names can contain proper names and technical terms.
 // Provider proper names, wire formats and a timezone identifier. Match
 // whole phrases so an English instruction containing one still fails.
 let rest=text.replace(/\b(?:Twelve Data|Twelve|Alpha Vantage|Massive|Finnhub|America\/New_York|Content-Type|AAPL|EUR|EURUSD|time,open,high,low,close,volume)\b/g,'').replace(/docs\/scripting\.md|\.lumen\.txt|application\/json|text\/plain/g,'');
 for(const label of known)if(label&&rest.includes(label))rest=rest.split(label).join(' ');
 // Numeric intervals, units, ISO dates and keyboard mnemonics.
 rest=rest.replace(/\b\d+(?:\.\d+)?(?:ms|px|[smhdwDHM])\b/g,'');
 return (rest.match(/[A-Za-z]+\d*/g)||[]).filter(word=>!terminology.has(word)&&!/^([A-Z]|F\d{1,2})$/.test(word));
}
