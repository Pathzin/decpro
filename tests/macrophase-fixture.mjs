import {readFileSync} from '../scripts/source-files.mjs';
import {readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';
export const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',ua='20000000-0000-4000-8000-000000000001',ub='20000000-0000-4000-8000-000000000002',customer='30000000-0000-4000-8000-000000000001';
export async function fixture({through}={}){const db=new PGlite({extensions:{pg_trgm}});const base=readFileSync(new URL('./database.test.mjs',import.meta.url),'utf8').match(/await db\.exec\(`([\s\S]*?)`\);/)[1].replace(/\$\{(ua|ub|a|b)\}/g,(_,k)=>({ua,ub,a,b})[k]);await db.exec(base);const root=new URL('../supabase/migrations/',import.meta.url);for(const name of readdirSync(root).filter(n=>n.endsWith('.sql')&&(!through||n<=through)).sort())await db.exec(readFileSync(new URL(name,root),'utf8'));
 const rpc=async(name,args=[])=> (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result;
 const as=async(user,fn)=>{await db.exec("update decpro_private.write_attempts set window_started_at=now()-interval '11 minutes';set role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);try{return await fn();}finally{await db.exec("reset role;select set_config('request.jwt.claim.sub','',false)");}};
 await db.query("insert into auth.users(id,email) values($1,'client@example.test')",[customer]);await db.query("insert into decpro_accounts values($1,'client',now())",[customer]);await db.query("insert into client_profiles(user_id,full_name,phone,city,state,budget) values($1,'Client','11999999999','Assis','SP',10000)",[customer]);
 const client=(await db.query("insert into clients(organization_id,full_name,linked_user_id) values($1,'Client',$2) returning id",[a,customer])).rows[0].id;
 const event=(await db.query("insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values($1,$2,'Fixture event','Couple','Casamento','2035-11-15','Venue') returning id",[a,client])).rows[0].id;
 return {db,rpc,as,client,event};}
