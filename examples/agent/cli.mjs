const fail=(code,message)=>({ok:false,error:{code,message,path:'$'}});
try{
 const command=JSON.parse(process.argv[2]||'{"cmd":"getState"}'),url=new URL(process.env.LUMEN_AGENT_URL||'http://127.0.0.1:4180');
 if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password)throw Error('Use the local http://127.0.0.1 relay');
 const {token}=await (await fetch(new URL('/session',url),{signal:AbortSignal.timeout(3000)})).json();
 const response=await fetch(new URL('/command',url),{method:'POST',headers:{'Content-Type':'application/json','X-Lumen-Session':token},body:JSON.stringify(command),signal:AbortSignal.timeout(20000)}),result=await response.json();
 console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;
}catch(error){console.log(JSON.stringify(fail('CLI',error.message),null,2));process.exitCode=1;}
