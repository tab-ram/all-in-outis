// Standalone experiment: temporary identities, in-memory storage, no production routes.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const sessions = [randomUUID(), randomUUID()];
const mf = new Miniflare(convertV4MiniflareOptions({ workers:[{ name:'probe', modules:true, compatibilityDate:'2026-01-01',
  d1Databases:['DB'], bindings:{ TEST_SESSIONS:sessions, MASTER:[...randomBytes(32)] },
  script:`export default { async fetch(req,env){
    const user=env.TEST_SESSIONS.indexOf(req.headers.get('authorization'));
    if(user<0)return new Response(null,{status:401});
    const db=env.DB;
    const key=await crypto.subtle.importKey('raw',new Uint8Array(env.MASTER),'AES-GCM',false,['encrypt','decrypt']);
    if(req.method==='POST'){
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const raw=await req.arrayBuffer();
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,raw);
      await db.prepare('insert into sample values(?,?,?,?)').bind(user,'record-'+user,iv.buffer,cipher).run();
      return Response.json({saved:true});
    }
    const id=new URL(req.url).pathname.slice(1);
    const row=await db.prepare('select * from sample where owner=? and id=?').bind(user,id).first();
    if(!row)return new Response(null,{status:404});
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(row.iv)},key,new Uint8Array(row.cipher));
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    // Test-only proof of round-trip, computed inside the worker.
    return Response.json({id,proof:Array.from(new Uint8Array(digest))});
  }}` }] }));
try {
 const db=await mf.getD1Database('DB');
 await db.exec('create table sample(owner integer,id text,iv blob,cipher blob)');
 const call=(user,path,body)=>mf.dispatchFetch('https://probe.test/'+path,{method:body?'POST':'GET',headers:user==null?{}:{authorization:sessions[user]},body});
 for(const user of [0,1]){
   const sample=randomBytes(40).toString('hex');
   assert.deepEqual(await (await call(user,'',sample)).json(),{saved:true});
   const row=await db.prepare('select cipher from sample where owner=?').bind(user).first();
   assert.equal(Buffer.from(row.cipher).includes(Buffer.from(sample)),false);
   const id='record-'+user;
   assert.deepEqual(await (await call(user,id)).json(),{id,proof:[...new Uint8Array(await crypto.subtle.digest('SHA-256',Buffer.from(sample)))]});
   assert.equal((await call(1-user,id)).status,404);
   assert.equal((await call(null,id)).status,401);
 }
 console.log('PASS: two temporary identities; own read, peer denied, anonymous denied; encrypted storage and server-only round trip.');
}finally{await mf.dispose();}
