import {readFileSync,existsSync} from './source-files.mjs';
// Read-only probes. Never creates users, uploads assets or mutates remote data.

import {createClient} from '@supabase/supabase-js';
const env={...process.env};
for(const file of ['.env.local','.env.audit.local']) if(existsSync(file)) for(const line of readFileSync(file,'utf8').split(/\r?\n/)) {const match=line.match(/^([A-Z_]+)=(.*)$/);if(match && !env[match[1]]) env[match[1]]=match[2].replace(/^['"]|['"]$/g,'');}
const url=env.NEXT_PUBLIC_SUPABASE_URL,key=env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if(!url || !key) throw new Error('Supabase URL/key required.');
const tables=['clients','events','inventory_items','suppliers','supplier_catalog_items','event_suppliers','supplier_requests','event_tasks','event_colors','event_references','inventory_reservations','quotes','quote_items','transactions','appointments'];
const results=[];
const anonymous=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
for(const table of tables) {const start=performance.now();const {data,error}=await anonymous.from(table).select('id').limit(1);results.push({probe:'anonymous',table,denied:Boolean(error) || !data?.length,code:error?.code,ms:Math.round(performance.now()-start)});}
async function authenticated(email,password,admin=false) {
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await client.auth.signInWithPassword({email,password});
 if(error || !data.session) {results.push({probe:admin?'admin-login':'login',passed:false,code:error?.code});return;}
 try {
  if(admin) {const membership=await client.from('platform_admins').select('user_id').eq('user_id',data.user.id).maybeSingle();results.push({probe:'admin-membership',passed:Boolean(membership.data),code:membership.error?.code});const list=await client.rpc('decpro_admin_organizations_page',{p_page:1});results.push({probe:'admin-page',passed:!list.error,rows:list.data?.rows?.length,code:list.error?.code});return;}
  const membership=await client.from('organization_members').select('organization_id').eq('user_id',data.user.id).limit(1);
  const org=membership.data?.[0]?.organization_id;
  if(!org){results.push({probe:'membership',passed:false});return;}
  const organization=await client.from('organizations').select('status').eq('id',org).single();
  results.push({probe:'active-test-account',passed:!organization.error && organization.data?.status==='active'});
  if(organization.error || organization.data?.status!=='active')return;
  for(const table of tables){const start=performance.now();const q=await client.from(table).select('id,organization_id').eq('organization_id',org).limit(24);results.push({probe:'authenticated-read',table,passed:!q.error && q.data.every(row=>row.organization_id===org),rows:q.data?.length,code:q.error?.code,ms:Math.round(performance.now()-start)});
   if(env.AUDIT_OTHER_ORGANIZATION_ID){const foreign=await client.from(table).select('id').eq('organization_id',env.AUDIT_OTHER_ORGANIZATION_ID).limit(1);results.push({probe:'cross-tenant',table,passed:Boolean(foreign.error) || !foreign.data?.length});}}
  for(const [rpc,args] of [['decpro_financial_summary',{}],['decpro_inventory_categories',{}],['decpro_inventory_reserved',{p_item_ids:[],p_date:'2026-10-07'}],['decpro_calendar_page',{p_from:'2026-10-07',p_until:'2026-11-07',p_page:1}]]){const response=await client.rpc(rpc,{p_organization_id:org,...args});results.push({probe:'rpc',rpc,passed:!response.error,code:response.error?.code});}
 } finally {await client.auth.signOut({scope:'local'});}
}
if(env.AUDIT_TEST_EMAIL && env.AUDIT_TEST_PASSWORD) await authenticated(env.AUDIT_TEST_EMAIL,env.AUDIT_TEST_PASSWORD);
else results.push({probe:'authenticated-flows',skipped:true,reason:'Dedicated test credentials not provided; no mock substitutes remote validation.'});
if(env.AUDIT_ADMIN_EMAIL && env.AUDIT_ADMIN_PASSWORD) await authenticated(env.AUDIT_ADMIN_EMAIL,env.AUDIT_ADMIN_PASSWORD,true);
else results.push({probe:'admin',skipped:true,reason:'Dedicated admin test credentials not provided.'});
console.log(JSON.stringify(results,null,2));
if(results.some(row=>row.passed===false || row.denied===false)) process.exitCode=1;
