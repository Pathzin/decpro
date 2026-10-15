// Isolated production CSS/fonts + actual component fixtures; never remote writes.
import {spawn,spawnSync} from 'node:child_process';
import {createPerformanceAPI,challengeSecret} from './global-performance-fixture.mjs';
const api=createPerformanceAPI(0);await new Promise(r=>api.server.listen(0,'127.0.0.1',r));
const app=spawn(process.execPath,['--require','./scripts/global-fetch-adapter.cjs','node_modules/next/dist/bin/next','start','--port','3110'],{windowsHide:true,stdio:'ignore',env:{...process.env,DECPRO_AUDIT_API:'http://127.0.0.1:'+api.server.address().port,ADMIN_CHALLENGE_SECRET:challengeSecret,SUPABASE_SERVICE_ROLE_KEY:'unused-audit-key'}});
try{for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:3110')).ok)break;}catch{}if(i===99)throw Error('Visual QA server did not start');await new Promise(r=>setTimeout(r,100));}
for(const file of ['audit-client-catalog.mjs','audit-account-provider.mjs','audit-portal-hydration.mjs'])await new Promise((resolve,reject)=>{const run=spawn(process.execPath,['scripts/'+file],{windowsHide:true,stdio:'inherit'});run.on('error',reject);run.on('exit',code=>code===0?resolve():reject(Error(file+' failed: '+code)));});
}finally{if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();api.server.close();}
