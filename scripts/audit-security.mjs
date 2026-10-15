import {readFileSync,existsSync} from './source-files.mjs';
// Defensive read-only checks. Never print credentials, row IDs, user data or URLs
// from the configured environment. Remote mode performs anonymous SELECT only.
import {readdirSync,writeFileSync} from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
const env = { ...process.env };
const applicationKeys=[];
if (existsSync('.env.local')) for (const line of readFileSync('.env.local','utf8').split(/\r?\n/)) {
  const match=line.match(/^\s*([A-Z_][A-Z_0-9]*)\s*=\s*(.*)$/);
  if(match){applicationKeys.push(match[1]);if(!env[match[1]])env[match[1]]=match[2].replace(/^['"]|['"]$/g,'');}
}
const secretNames=[...new Set(['SUPABASE_SERVICE_ROLE_KEY','ADMIN_SECURITY_ANSWER_HASH','ADMIN_CHALLENGE_SECRET',...applicationKeys.filter(name=>!name.startsWith('NEXT_PUBLIC_')&&/(SECRET|PASSWORD|TOKEN|PRIVATE|ANSWER_HASH|DATABASE|SERVICE_ROLE|API_KEY|DSN)/.test(name))])];
const secrets=secretNames.filter(name=>env[name]?.length>=8).map(name=>({name,values:[env[name],Buffer.from(env[name]).toString('base64'),encodeURIComponent(env[name])]}));
function files(root){if(!existsSync(root))return [];return readdirSync(root,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(root,e.name)):[join(root,e.name)]);}
const roots=['src','public','tests','docs','supabase','scripts','.next/static'];
const paths=[...roots.flatMap(files),'README.md','AGENTS.md','CLAUDE.md','.env.example','next.config.ts','eslint.config.mjs','tsconfig.json','package.json','package-lock.json'].filter(existsSync);
const leaks=[]; const publicSecrets=[]; const embeddedCredentials=[];
for(const path of paths){if(!/\.(?:tsx?|m?js|json|md|css|sql|html|txt|map)$|\.env\.example$/.test(path))continue;
  const source=readFileSync(path,'utf8');
  for(const secret of secrets)if(secret.values.some(value=>source.includes(value)))leaks.push({file:relative('.',path),variable:secret.name});
  for(const match of source.matchAll(/NEXT_PUBLIC_[A-Z_0-9]*(?:SECRET|SERVICE_ROLE|PASSWORD|PRIVATE|ANSWER_HASH)[A-Z_0-9]*/g))publicSecrets.push({file:relative('.',path),variable:match[0]});
  if(/(?:sk-(?:proj-)?[A-Za-z0-9_-]{20,}|sb_secret_[A-Za-z0-9_-]{16,}|AKIA[A-Z0-9]{16}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN(?: [A-Z]+)? PRIVATE KEY-----|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/.test(source))embeddedCredentials.push({file:relative('.',path),risk:'Credential-shaped literal; review required without printing its value'});
}
for(const name of applicationKeys.filter(name=>name.startsWith('NEXT_PUBLIC_'))){const value=env[name]||'';let role;try{role=JSON.parse(Buffer.from(value.split('.')[1]||'','base64url').toString('utf8')).role;}catch{/* Not a JWT. */}if(role==='service_role'||value.startsWith('sb_secret_')||/(SECRET|PASSWORD|TOKEN|PRIVATE|ANSWER_HASH|SERVICE_ROLE)/.test(name))publicSecrets.push({file:'.env.local',variable:name});}
const tracked=spawnSync('git',['ls-files','-z'],{encoding:'utf8'}).stdout.split('\0').filter(Boolean);
for(const path of tracked){const staged=spawnSync('git',['show',`:${path}`],{encoding:'utf8',maxBuffer:10*1024*1024});if(staged.status!==0)continue;for(const secret of secrets)if(secret.values.some(value=>staged.stdout.includes(value)))leaks.push({file:`git-index:${path}`,variable:secret.name});}
const results={scannedFiles:paths.length,leaks,publicSecrets,embeddedCredentials,trackedEnvironmentFiles:tracked.filter(p=>/(^|\/)\.env/.test(p)&&p!=='.env.example'),
  gitHasCommits:spawnSync('git',['rev-parse','--verify','HEAD'],{stdio:'ignore'}).status===0,
  environmentPresent:secretNames.map(variable=>({variable,present:!!env[variable]})),
  exampleHasOnlyEmptyValues:readFileSync('.env.example','utf8').split(/\r?\n/).filter(line=>line.trim()&&!line.trim().startsWith('#')).every(line=>/^[A-Z_0-9]+=$/.test(line)),
  publicConfigurationFiles:files('public').filter(p=>/(?:\.env|\.git|\.sql$|\.log$|\.bak$|\.map$)/i.test(p)),remote:[]};
if(process.argv.includes('--remote')){
  if(!env.NEXT_PUBLIC_SUPABASE_URL||!env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)throw new Error('Supabase configuration missing');
  const client=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const tables=['organizations','organization_members','subscriptions','profiles','platform_admins','clients','events','inventory_items','suppliers','supplier_catalog_items','event_suppliers','supplier_requests','event_tasks','event_colors','event_references','inventory_reservations','quotes','quote_items','transactions','appointments','decpro_accounts','client_profiles','provider_profiles','provider_service_areas','provider_portfolio','provider_partnerships','client_favorites','conversations','messages','client_contracts','contract_installments','contract_payments','contract_history'];
  for(const table of tables){const column=['organization_members','platform_admins','decpro_accounts','client_profiles'].includes(table)?'user_id':table==='subscriptions'?'organization_id':['provider_service_areas','provider_partnerships','client_favorites'].includes(table)?'provider_id':'id';
    const {data,error}=await client.from(table).select(column).limit(1);
    results.remote.push({table,noAnonymousRows:error?.code==='42501'||(!error&&!data?.length),code:error?.code||null});
  }
  // Managed Auth settings are public metadata. Never print providers/config bodies.
  const response=await fetch(new URL('/auth/v1/settings',env.NEXT_PUBLIC_SUPABASE_URL),{headers:{apikey:env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}});
  if(response.ok){const settings=await response.json();results.authSettings={checked:true,emailAutoconfirm:settings.mailer_autoconfirm===true,signupEnabled:settings.disable_signup===false};}
  else results.authSettings={checked:false,status:response.status};
  // Introspection of the root typename only, without reading application rows.
  const graphql=await fetch(new URL('/graphql/v1',env.NEXT_PUBLIC_SUPABASE_URL),{method:'POST',headers:{apikey:env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({query:'{ __typename }'})});
  const metadata=await graphql.json().catch(()=>null);
  results.graphql={status:graphql.status,rootQueryAvailable:metadata?.data?.__typename==='Query'};
}
writeFileSync('docs/SECURITY-SCAN.json',JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results,null,2));
if(leaks.length||publicSecrets.length||embeddedCredentials.length||results.trackedEnvironmentFiles.length||!results.exampleHasOnlyEmptyValues||results.publicConfigurationFiles.length||results.remote.some(r=>!r.noAnonymousRows))process.exitCode=1;
