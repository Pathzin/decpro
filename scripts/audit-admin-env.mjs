// Local, read-only diagnostics. Never log environment values or loadedEnvFiles.
import {readFileSync,existsSync,mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import bcrypt from 'bcryptjs';
const require=createRequire(import.meta.url);
export const adminNames=['ADMIN_SECURITY_QUESTION','ADMIN_SECURITY_ANSWER_HASH','ADMIN_CHALLENGE_SECRET','ADMIN_SENSITIVE_DATA_HASH'];
export const bcryptPattern=/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
export function metadata(value){
 const v=value||'';
 return {present:!!v,length:v.length,bcrypt:bcryptPattern.test(v),prefix:v.match(/^\$2[aby]\$/)?.[0].slice(1,-1)||null,dollars:(v.match(/\$/g)||[]).length,backslashes:(v.match(/\\/g)||[]).length};
}
// A fresh child is important: @next/env caches its initial process environment.
// Only whitelisted metadata crosses stdout, even if dotenv reports an error.
export function inspectNext(directory,development=true,inherit=true){
 const env={...process.env,NODE_ENV:development?'development':'production'};
 delete env.__NEXT_PROCESSED_ENV;
 if(!inherit)for(const name of adminNames)delete env[name];
 const code=`const {loadEnvConfig}=require(${JSON.stringify(require.resolve('@next/env'))});
 const names=${JSON.stringify(adminNames)},re=/^\\$2[aby]\\$\\d{2}\\$[./A-Za-z0-9]{53}$/;
 const inherited=Object.fromEntries(names.map(n=>[n,process.env[n]!==undefined]));let loadError=false;
 const r=loadEnvConfig(process.argv[1],${development},{info(){},error(){loadError=true;}},true);
 const vars=Object.fromEntries(names.map(n=>{const v=process.env[n]||'';return [n,{present:!!v,length:v.length,bytes:Buffer.byteLength(v),bcrypt:re.test(v),prefix:v.match(/^\\$2[aby]\\$/)?.[0].slice(1,-1)||null,dollars:(v.match(/\\$/g)||[]).length,backslashes:(v.match(/\\\\/g)||[]).length,source:inherited[n]?'process.env':r.loadedEnvFiles.find(f=>Object.hasOwn(f.env||{},n))?.path||null}]}));
 process.stdout.write(JSON.stringify({loadError,mode:${JSON.stringify(development?'development':'production')},files:r.loadedEnvFiles.map(f=>f.path),vars}));`;
 const child=spawnSync(process.execPath,['-e',code,resolve(directory)],{env,encoding:'utf8',windowsHide:true});
 if(child.status!==0)throw Error('Não foi possível executar a leitura isolada do ambiente. Nenhum valor foi registrado.');
 return JSON.parse(child.stdout);
}
export function configurationStatus(audit){
 const v=audit.vars;
 return {
  ADMIN_SECURITY_QUESTION:v.ADMIN_SECURITY_QUESTION.present,
  ADMIN_SECURITY_ANSWER_HASH:v.ADMIN_SECURITY_ANSWER_HASH.bcrypt,
  ADMIN_CHALLENGE_SECRET:v.ADMIN_CHALLENGE_SECRET.bytes>=32,
  ADMIN_SENSITIVE_DATA_HASH:v.ADMIN_SENSITIVE_DATA_HASH.bcrypt,
 };
}
export function syntaxExperiment(){
 // Test-only credential: never saved to the project or used as an admin password.
 // An unescaped hash whose salt starts with '.' or '/' can accidentally survive
 // this dotenv-expand version. Exercise a word character to expose expansion.
 let hash;do{hash=bcrypt.hashSync('teste-temporario',12);}while(!/\w/.test(hash[7]));
 const escaped=hash.replace(/\$/g,'\\$');
 const variants={raw:hash,doubleQuoted:`"${hash}"`,singleQuoted:`'${hash}'`,escaped,escapedDoubleQuoted:`"${escaped}"`,escapedSingleQuoted:`'${escaped}'`};
 const rows=[];
 for(const [syntax,value] of Object.entries(variants)){
  const directory=mkdtempSync(join(tmpdir(),'decpro-admin-env-')),file=join(directory,'.env.local');
  try{
   writeFileSync(file,`ADMIN_SECURITY_ANSWER_HASH=${value}\n`,{encoding:'utf8',mode:0o600});
   const result=inspectNext(directory,true,false).vars.ADMIN_SECURITY_ANSWER_HASH;
   rows.push({syntax,beforeLength:hash.length,beforeValid:bcryptPattern.test(hash),afterLength:result.length,afterValid:result.bcrypt});
  }finally{if(existsSync(file))unlinkSync(file);rmdirSync(directory);}
 }
 return rows;
}
export function fileAudit(directory){
 const files=['.env.development.local','.env.production.local','.env.test.local','.env.local','.env.development','.env.production','.env.test','.env'];
 return files.map(file=>{
  const path=join(directory,file);if(!existsSync(path))return {file,present:false};
  const bytes=readFileSync(path),text=bytes.toString('utf8'),definitions=[];
  text.split(/\r?\n/).forEach((line,index)=>{
   const match=line.match(/^\s*(?:export\s+)?(ADMIN_SECURITY_QUESTION|ADMIN_SECURITY_ANSWER_HASH|ADMIN_CHALLENGE_SECRET|ADMIN_SENSITIVE_DATA_HASH)\s*=(.*)$/);
   if(!match)return;
   let value=match[2].trim();const quoted=/^(["']).*\1$/.test(value);
   if(quoted)value=value.slice(1,-1);
   definitions.push({name:match[1],line:index+1,quoted,...metadata(value),afterDollarUnescape:metadata(value.replace(/\\\$/g,'$'))});
  });
  return {file,present:true,utf8BOM:bytes.subarray(0,3).equals(Buffer.from([239,187,191])),utf16BOM:bytes.subarray(0,2).equals(Buffer.from([255,254])),NUL:text.includes('\0'),replacementCharacters:(text.match(/\uFFFD/g)||[]).length,definitions};
 });
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 try{
  const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
  if(process.argv.includes('--syntax'))console.log(JSON.stringify(syntaxExperiment(),null,2));
  else if(process.argv.includes('--details'))console.log(JSON.stringify({files:fileAudit(root),development:inspectNext(root,true),production:inspectNext(root,false)},null,2));
  else {const status=configurationStatus(inspectNext(root));for(const [name,ok] of Object.entries(status))console.log(`${name}: ${ok?'OK':'FALTA/INVALIDO'}`);if(Object.values(status).some(ok=>!ok))process.exitCode=1;}
 }catch{console.error('Auditoria local indisponível. Nenhum valor foi registrado.');process.exitCode=1;}
}
