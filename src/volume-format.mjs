// Display only: share amount precision across legends, tape and wallet cards.
export function formatVolume(input){
  const value=Number(input);
  if(input==null||!Number.isFinite(value))return '—';
  const magnitude=Math.abs(value);
  if(magnitude>=1000){
    const unit=magnitude>=1e9?1e9:magnitude>=1e6?1e6:1e3;
    const suffix=unit===1e9?'B':unit===1e6?'M':'K';
    const scaled=value/unit;
    return scaled.toFixed(2).replace(/\.?0+$/,'')+suffix;
  }
  if(magnitude>=1)return value.toFixed(2);
  return magnitude===0?'0':Number(value.toPrecision(4)).toString();
}
