# Optional bonding-curve data · rc.39

The chart does not discover pools or call an RPC/exchange. This optional public
feed contract is opt-in; absence produces no badge:

```js
const feed={
  // existing info/history/subscribe…
  async getBondingCurve(symbol){
    return {progress:.72, marketCap:720000, graduationCap:1000000,
      raised:72,target:100,status:'active',updatedAt:Date.now()};
  },
  subscribeBondingCurve(symbol,onValue){ /* host-owned updates */ return ()=>{}; }
};
const chart=new Lumen.Chart(el,{datafeed:feed,crypto:{bonding:true}});
```

progress must be finite0..1, status active/graduated, updatedAt a nonnegative safe
integer in UTC milliseconds. Optional caps/raised/target are finite nonnegative
numbers≤1e18 in feed-defined units. Unknown fields are dropped; text is rendered
with textContent, never HTML. Garbage becomes a neutral invalid-data note. Async
responses are generation-gated and subscriptions released on source change or
destroy. The recorded demo `?crypto=1` supplies a **synthetic**72% example locally,
explicitly marked in the badge tooltip. It is not a real token launch.
