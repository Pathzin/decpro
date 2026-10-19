// Explicitly update legacy positive test scenarios to use the real new lifecycle.
// Negative lifecycle tests call the raw RPC and assert bypasses are rejected.
export function signedLifecycle(rpc){return async(name,args=[])=>{
 const activate=name==='decpro_create_managed_contract'&&args[3]&&args[1]?.activate===true;
 const id=await rpc(name,activate?[args[0],{...args[1],activate:false},...args.slice(2)]:args);
 if(activate){const doc=await rpc('decpro_contract_document',[id]);if(doc.state==='draft'){await rpc('decpro_contract_signature_action',[id,'physical',doc.hash,true,'2026-01-01','Cliente do Contrato']);await rpc('decpro_contract_signature_action',[id,'review',doc.hash,true]);}}
 return id;
};}
