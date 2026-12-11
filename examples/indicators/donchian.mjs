export const donchian = {
  id:'CUSTOM_DONCHIAN', name:'Donchian Channel', shortName:'Donchian',
  pane:'overlay',
  inputs:[{key:'period',label:'周期',type:'number',default:20,min:1,max:500,step:1}],
  outputs:[
    {key:'upper',label:'上轨',style:'band',color:'accent'},
    {key:'lower',label:'下轨',style:'line',color:'accent'}
  ],
  compute(ctx) {
    const upper=Array(ctx.length).fill(NaN), lower=upper.slice();
    for(let i=ctx.params.period-1;i<ctx.length;i++) {
      upper[i]=-Infinity; lower[i]=Infinity;
      for(let j=i-ctx.params.period+1;j<=i;j++) {
        upper[i]=Math.max(upper[i],ctx.high(j));
        lower[i]=Math.min(lower[i],ctx.low(j));
      }
    }
    return {upper,lower};
  }
};
