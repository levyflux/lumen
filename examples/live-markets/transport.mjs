const RPC = process.env.ETH_RPC_URL || 'https://ethereum-rpc.publicnode.com';
export async function post(url,body){
  const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
}
const payload=(method,params,id)=>({jsonrpc:'2.0',id,method,params});
function result(response){
  if(response?.error || response?.result==null)throw Error('Incomplete Ethereum RPC response');
  return response.result;
}
export async function rpc(method,params){return result(await post(RPC,payload(method,params,1)));}
export async function batch(calls){
  const rows=[];
  for(let i=0;i<calls.length;i+=16){
    const payloads=calls.slice(i,i+16).map(([m,p],j)=>payload(m,p,j+1));
    const responses=await post(RPC,payloads);
    const map=new Map(responses.map(r=>[r.id,r]));
    rows.push(...payloads.map(r=>result(map.get(r.id))));
  }
  return rows;
}
export const info = body => post('https://api.hyperliquid.xyz/info',body);
