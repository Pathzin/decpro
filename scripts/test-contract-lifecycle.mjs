// Contracts are registered records: no document or signature step exists.
// Positive scenarios that ask to activate an accepted-proposal contract mark it
// as closed through the normal manager transition (a no-op when already active).
export function signedLifecycle(rpc){return async(name,args=[])=>{
 const id=await rpc(name,args);
 if(name==='decpro_create_managed_contract'&&args[3]&&args[1]?.activate===true)await rpc('decpro_contract_transition',[id,'confirmed']);
 return id;
};}
