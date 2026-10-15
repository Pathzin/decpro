/* eslint-disable @typescript-eslint/no-require-imports -- Node --require preload is CommonJS. */
// QA ONLY: preload explicitly into the isolated Next process. Never import in app.
// All Supabase transport is replaced locally, including accidental writes.
if(!process.env.DECPRO_AUDIT_API)throw Error('Audit adapter needs a local fixture API');
const original=global.fetch;
const {AsyncLocalStorage}=require('node:async_hooks'),http=require('node:http'),context=new AsyncLocalStorage(),emit=http.Server.prototype.emit;
http.Server.prototype.emit=function(event,...args){if(event==='request')return context.run({route:args[0].url,prefetch:args[0].headers['next-router-prefetch']==='1'},()=>emit.call(this,event,...args));return emit.call(this,event,...args);};
global.fetch=async(input,init)=>{
 const request=input instanceof Request?input:null,url=String(request?.url||input);
 if(!/\/(auth|rest|storage)\/v1(?:\/|$)/.test(url))return original(input,init);
 const headers=new Headers(init?.headers||request?.headers),body=init?.body||(request&&request.method!=='GET'&&request.method!=='HEAD'?await request.clone().text():null);
 return original(process.env.DECPRO_AUDIT_API+'/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...context.getStore(),url,method:init?.method||request?.method||'GET',accept:headers.get('accept'),authorization:headers.get('authorization'),prefer:headers.get('prefer'),range:headers.get('range'),body:typeof body==='string'?body:null})});
};
