// 로컬 표를 적용하고 실제 기록 조회가 준비된 뒤에만 화면을 연다.
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,watchFile,unwatchFile} from 'node:fs';
import {homedir} from 'node:os';import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

mkdirSync('dist',{recursive:true});
const children=new Set();
function run(args){const p=spawn(process.execPath,args,{stdio:'inherit'});children.add(p);p.once('exit',()=>children.delete(p));return p;}
function database(schemaOnly=false){return new Promise((resolve,reject)=>{const p=run(['scripts/db-init.mjs',...(schemaOnly?['--schema-only']:[])]);p.once('error',reject);p.once('exit',code=>code===0?resolve():reject(Error('저장 표를 준비하지 못했어요. db-init 종료 코드: '+code)));});}
function stop(code){unwatchFile('schema.sql');for(const p of children)p.kill('SIGTERM');process.exit(code);}
process.on('SIGINT',()=>stop(0));process.on('SIGTERM',()=>stop(0));
try{
  await database();
  const env=process.env.BAZE_SECRETS_FILE||join(homedir(),'.config/factchat/project.env');
  const backend=run(['node_modules/wrangler/bin/wrangler.js','dev','--ip','0.0.0.0','--port','8787',...(existsSync(env)?['--env-file',env]:[])]);
  backend.once('exit',code=>stop(code||1));
  const deadline=Date.now()+60000;let ready=false;
  while(Date.now()<deadline){try{const ok=await Promise.all(['records','activities'].map(async path=>{const r=await fetch('http://127.0.0.1:8787/api/somebodies/'+path,{headers:{'x-baze-user':'preview-startup-check'},signal:AbortSignal.timeout(1500)});return r.ok&&Array.isArray(await r.json())}));if(ok.every(Boolean)){ready=true;break}}catch{}await delay(200)}
  if(!ready)throw Error('연결 활동 조회가 준비되지 않아 미리보기를 시작하지 않았어요.');
  let pending=Promise.resolve();watchFile('schema.sql',{interval:250},(curr,prev)=>{if(curr.mtimeMs===prev.mtimeMs)return;pending=pending.then(()=>database(true)).catch(e=>console.error(e.message))});
  run(['node_modules/vite/bin/vite.js','--strictPort']).once('exit',code=>stop(code||0));
}catch(e){console.error(e.message);stop(1)}
