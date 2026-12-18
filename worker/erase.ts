import {Hono} from 'hono';
import type {Bindings} from './lib';
const api=new Hono<{Bindings:Bindings;Variables:{owner:string}}>();
api.delete('/list/:gid/:m',async c=>{
  const {gid,m}=c.req.param(),owner=c.get('owner'),db=c.env.DB,b=await c.req.json().catch(()=>null);
  if(!/^[0-6]$/.test(m)||b?.confirm!=='list'||!Array.isArray(b.ids)||!b.ids.length||!b.ids.every((id:unknown)=>typeof id==='string'&&id.length===36))return c.json({error:'삭제할 목록을 다시 확인해 주세요.'},400);
  const r=await db.prepare(`DELETE FROM module_records WHERE gid=? AND m=? AND id IN (SELECT value FROM json_each(?)) AND EXISTS(SELECT 1 FROM somebody WHERE id=? AND owner=?) AND NOT EXISTS(SELECT 1 FROM shared_activity WHERE source=module_records.id)`).bind(gid,+m,JSON.stringify(b.ids),gid,owner).run();
  return r.meta.changes?c.json({removed:r.meta.changes}):c.json({error:'삭제할 일반 기록이 없어요.'},404);
});
api.delete('/group/:gid',c=>purge(c,c.req.param('gid')));
api.delete('/personal',c=>purge(c,null));
import type {Context} from 'hono';
async function purge(c:Context<{Bindings:Bindings;Variables:{owner:string}}>,gid:string|null){
  const owner=c.get('owner'),db=c.env.DB,b=await c.req.json().catch(()=>null);
  if(b?.confirm!==(gid===null?'personal':'group'))return c.json({error:'삭제 범위를 확인해 주세요.'},400);
  const groups='SELECT id FROM somebody WHERE owner=?'+(gid===null?'':' AND id=?');
  const args=gid===null?[owner]:[owner,gid];
  const scope=(sql:string)=>db.prepare(sql).bind(...args);
  const notes=`SELECT id FROM clip_note WHERE gid IN (${groups})`,acts=`SELECT id FROM shared_activity WHERE gid IN (${groups})`,installs=`SELECT id FROM catalog_install WHERE gid IN (${groups})`;
  const statements=[scope(`SELECT id FROM clip_track WHERE note IN (${notes})`)];
  if(gid!==null){statements.push(db.prepare(`UPDATE dashboard_layout SET cards=(SELECT json_group_array(json(value)) FROM json_each(cards) WHERE json_extract(value,'$.gid') NOT IN (${groups}) AND json_extract(value,'$.aid') NOT IN (${acts})) WHERE owner=?`).bind(...args,...args,owner));}
  for(const [table,key,ids] of [['clip_track','note',notes],['clip_note','gid',groups],['activity_day','aid',acts],['shared_activity','gid',groups],['catalog_entry','installation',installs],['catalog_install','gid',groups],['module_records','gid',groups],['somebody_look','gid',groups],['widget_layout','gid',groups],['somebody','id',groups]])statements.push(scope(`DELETE FROM ${table} WHERE ${key} IN (${ids})`));
  if(gid===null)for(const t of ['dashboard_layout','ai_meter','chat_allowance','personal_connection','catalog_report'])statements.push(db.prepare(`DELETE FROM ${t} WHERE owner=?`).bind(owner));
  const result=await db.batch<{id:string}>(statements);
  if(gid!==null&&!result.at(-1)?.meta.changes)return c.json({error:'내 섬바디를 찾지 못했어요.'},404);
  return c.json({tracks:result[0].results.map(t=>t.id)});
}
export default api;
