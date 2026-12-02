import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fixture,a,customer} from './macrophase-fixture.mjs';
const migration=new URL('../supabase/migrations/202611280004_romam_remove_assist.sql',import.meta.url);
test('upgrade removes Assist with existing usage and preserves invite retention and owner-only access',async()=>{
 const {db,rpc,event}=await fixture({through:'202611280003_zz.sql'});
 try {
  await db.query("insert into decpro_private.assist_usage(scope,subject_id,day) values('user',$1,current_date)",[customer]);
  await db.query("insert into event_guests(organization_id,event_id,full_name,invitation_hash,invitation_expires_at) values($1,$2,'Expired guest',repeat('a',64),now()-interval '1 day')",[a,event]);
  await db.exec(readFileSync(migration,'utf8'));
  assert.equal((await db.query("select count(*)::int n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='public' and (starts_with(proname,'decpro_assist_') or proname='decpro_take_assist_turn')) or (n.nspname='decpro_private' and (starts_with(proname,'enabled_original_decpro_assist_') or proname='enabled_original_decpro_take_assist_turn'))")).rows[0].n,0);
  assert.equal((await db.query("select to_regclass('decpro_private.assist_usage') relation")).rows[0].relation,null);
  assert.equal((await rpc('decpro_technical_retention')).expired_invites_revoked,1);
  assert.equal((await db.query('select count(*)::int n from events where id=$1',[event])).rows[0].n,1);
  for(const role of ['anon','authenticated','service_role']){await db.exec('set role '+role);try{await assert.rejects(rpc('decpro_technical_retention'),/permission denied/);}finally{await db.exec('reset role');}}
 }finally{await db.close();}
});
test('Assist routes, actions and navigation are absent',()=>{
 for(const path of ['src/app/(workspace)/assistente/page.tsx','src/app/cliente/assistente/page.tsx','src/app/assist-actions.ts','src/lib/assist','src/components/assist'])assert.equal(existsSync(new URL('../'+path,import.meta.url)),false,path);
 for(const path of ['src/lib/portal-navigation.ts','src/lib/marketplace/portal-navigation.ts','src/lib/landing-destination.ts','src/components/landing/client-resources.tsx','src/components/landing/continuation.tsx','src/components/home/sections.tsx','src/proxy.ts','src/app/robots.ts'])assert.doesNotMatch(readFileSync(new URL('../'+path,import.meta.url),'utf8'),/\/assistente|Romam Assist|AssistPreview/);
});
