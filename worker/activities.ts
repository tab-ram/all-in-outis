import { Hono } from "hono";
import {journalRead} from './journal-storage';
import {numberList} from '../src/activity';
import type { Bindings } from "./lib";
import { valid, type EntryData } from "../src/records";
import {
  modList,
  realDay,
  onDay,
  validCards,
  cardDefaults,
} from "../src/activity";
const api = new Hono<{ Bindings: Bindings; Variables: { owner: string } }>();
type Stored = {
  id: string;
  gid: string;
  title: string;
  start: string;
  days: string;
  mods: string;
  rev: number;
};
const select =
  "SELECT a.id,a.gid,a.title,a.start,a.days,a.mods,a.rev FROM shared_activity a JOIN somebody s ON s.id=a.gid WHERE s.owner=?";
api.get("/activities", async (c) => {
  const db = c.env.DB,
    o = c.get("owner");
  const [all, occ] = await journalRead(db,()=>db.batch([
    db.prepare(select + " ORDER BY a.rowid DESC").bind(o),
    db
      .prepare(
        "SELECT d.* FROM activity_day d JOIN shared_activity a ON a.id=d.aid JOIN somebody s ON s.id=a.gid WHERE s.owner=? ORDER BY d.day DESC",
      )
      .bind(o),
  ]));
  const by = new Map<string, unknown[]>();
  for (const d of occ.results as unknown as {
    aid: string;
    day: string;
    done: number;
    parts: string;
    seen: string;
  }[]) {
    const list = by.get(d.aid) || [];
    list.push({
      day: d.day,
      done: !!d.done,
      parts: JSON.parse(d.parts)??{},
      seen: numberList(JSON.parse(d.seen)),
    });
    by.set(d.aid, list);
  }
  return c.json(
    (all.results as unknown as Stored[]).map((a) => ({
      ...a,
      days: numberList(JSON.parse(a.days)),
      mods: numberList(JSON.parse(a.mods)),
      occ: by.get(a.id) || [],
    })),
  );
});
api.on(["POST", "PUT"], ["/activities", "/activities/:id"], async (c) => {
  const b = await c.req.json().catch(() => null),
    db = c.env.DB,
    o = c.get("owner"),
    update = c.req.method === "PUT";
  if (
    !b ||
    !modList(b.mods) ||
    (!update && !b.mods.length) ||
    !modList(b.days) ||
    !realDay(b.start) ||
    typeof b.title !== "string" ||
    !b.title.trim() ||
    b.title.length > 120 ||
    typeof b.gid !== "string"
  )
    return c.json({ error: "활동 이름·날짜·연결 모듈을 확인해 주세요." }, 400);
  const g = await db
    .prepare("SELECT modules FROM somebody WHERE id=? AND owner=?")
    .bind(b.gid, o)
    .first<{ modules: string }>();
  if (!g) return c.json({ error: "내 섬바디를 선택해 주세요." }, 404);
  const id = update ? c.req.param("id")! : crypto.randomUUID(),
    q = (sql: string) => db.prepare(sql),
    ops: D1PreparedStatement[] = [];
  const args = [
    b.title.trim(),
    b.start,
    JSON.stringify(b.days),
    JSON.stringify(b.mods),
  ];
  if (update) {
    const a = await q(select + " AND a.id=? AND a.gid=?")
      .bind(o, id, b.gid)
      .first<Stored>();
    if (!a || a.rev !== b.rev)
      return c.json({ error: "활동이 바뀌었어요. 새로고침해 주세요." }, 409);
    ops.push(
      q(
        "UPDATE shared_activity SET title=?,start=?,days=?,mods=?,rev=rev+1 WHERE id=? AND rev=?",
      ).bind(...args, id, b.rev),
    );
  } else {
    let original: { payload: string; m: number } | null = null;
    if (b.source) {
      original = await q(
        "SELECT payload,m FROM module_records WHERE id=? AND gid=? AND NOT EXISTS(SELECT 1 FROM shared_activity WHERE source=?)",
      )
        .bind(b.source, b.gid, b.source)
        .first();
      if (!original || !b.mods.includes(original.m))
        return c.json(
          { error: "이미 연결됐거나 사용할 수 없는 기록이에요." },
          409,
        );
    }
    ops.push(
      q(
        "INSERT INTO shared_activity(id,gid,source,title,start,days,mods) VALUES(?,?,?,?,?,?,?)",
      ).bind(id, b.gid, b.source || null, ...args),
    );
    if (original) {
      const d: EntryData = JSON.parse(original.payload);
      ops.push(
        q("INSERT INTO activity_day VALUES(?,?,?,?,?)").bind(
          id,
          d.day,
           Number(original.m === 0 ? d.done : original.m !== 5),
          JSON.stringify({ [original.m]: d }),
          JSON.stringify(b.mods),
        ),
      );
    }
  }
  ops.push(
    q(
      "UPDATE somebody SET modules=(SELECT json_group_array(value) FROM (SELECT value FROM json_each(somebody.modules) UNION SELECT value FROM json_each(?))) WHERE id=? AND owner=?",
    ).bind(JSON.stringify(b.mods), b.gid, o),
  );
  const res = await db.batch(ops);
  if (!res[0].meta.changes)
    return c.json({ error: "다른 변경이 있어요. 다시 열어 주세요." }, 409);
  return c.json({ id });
});
api.put("/activities/:id/day/:day", async (c) => {
  const { id, day } = c.req.param(),
    b = await c.req.json().catch(() => null),
    db = c.env.DB;
  const a = await db
    .prepare(select + " AND a.id=?")
    .bind(c.get("owner"), id)
    .first<Stored>();
  if (
    !a ||
    !realDay(day) ||
    !b ||
    !Number.isInteger(b.m) ||
    typeof b.done !== "boolean"
  )
    return c.json({ error: "활동과 날짜를 확인해 주세요." }, 400);
  const mods: number[] = JSON.parse(a.mods);
  if (
    !mods.includes(b.m) ||
    !(await db
      .prepare(
        "SELECT 1 FROM somebody,json_each(somebody.modules) j WHERE somebody.id=? AND j.value=?",
      )
      .bind(a.gid, b.m)
      .first())
  )
    return c.json({ error: "연결된 활성 모듈에서 기록해 주세요." }, 403);
  if (
    !onDay({ ...a, days: JSON.parse(a.days) }, day) &&
    !(await db
      .prepare("SELECT 1 FROM activity_day WHERE aid=? AND day=?")
      .bind(id, day)
      .first())
  )
    return c.json({ error: "반복 요일에 해당하지 않는 날짜예요." }, 400);
  const data = b.data ? { ...b.data, title: a.title, day, done: b.done } : null;
  if (
    (!data && ![0, 3].includes(b.m)) ||
    (data && (!valid(b.m, data) || JSON.stringify(data).length > 20000))
  )
    return c.json({ error: "모듈 입력값을 확인해 주세요." }, 400);
  const parts = JSON.stringify(data ? { [b.m]: data } : {});
  await db
    .prepare(
      "INSERT INTO activity_day VALUES(?,?,?,?,?) ON CONFLICT(aid,day) DO UPDATE SET done=excluded.done,parts=json_patch(activity_day.parts,excluded.parts),seen=(SELECT json_group_array(value) FROM (SELECT value FROM json_each(activity_day.seen) UNION SELECT value FROM json_each(excluded.seen)))",
    )
    .bind(id, day, Number(b.done), parts, JSON.stringify(mods))
    .run();
  return c.json({ ok: true });
});
api.get("/dashboard", async (c) => {
  const cards = await c.env.DB.prepare(
    "SELECT cards FROM dashboard_layout WHERE owner=?",
  )
    .bind(c.get("owner"))
    .first<string>("cards");
  return c.json(cards ? JSON.parse(cards) : cardDefaults);
});
api.put("/dashboard", async (c) => {
  const cards = await c.req.json().catch(() => null);
  if (!validCards(cards))
    return c.json(
      { error: "카드 이름과 설정을 확인해 주세요. 최대 40개까지 저장해요." },
      400,
    );
  await c.env.DB.prepare("INSERT OR REPLACE INTO dashboard_layout VALUES(?,?)")
    .bind(c.get("owner"), JSON.stringify(cards))
    .run();
  return c.json(cards);
});
export default api;
api.get('/widgets',async c=>{const db=c.env.DB,o=c.get('owner');const [layouts,notes,meter]=await db.batch<{gid:string;layout:string;n:number}>([db.prepare('SELECT w.gid,w.layout FROM widget_layout w JOIN somebody s ON s.id=w.gid WHERE s.owner=?').bind(o),db.prepare('SELECT n.gid,COUNT(*) n FROM clip_note n JOIN somebody s ON s.id=n.gid WHERE s.owner=? GROUP BY n.gid').bind(o),db.prepare("SELECT COUNT(*) n FROM ai_meter WHERE owner=? AND created>=datetime('now','-7 days')").bind(o)]);return c.json({layouts:Object.fromEntries(layouts.results.map(r=>[r.gid,JSON.parse(r.layout)])),notes:Object.fromEntries(notes.results.map(r=>[r.gid,r.n])),calls:meter.results[0]?.n||0})});
api.put('/widgets/:gid',async c=>{const b=await c.req.json().catch(()=>null);if(!b||!['order','hidden'].every(k=>Array.isArray(b[k])&&b[k].length<=400&&new Set(b[k]).size===b[k].length&&b[k].every((v:unknown)=>typeof v==='string'&&/^(m|c|x):[\w-]{1,80}$/.test(v))))return c.json({error:'위젯 배치를 확인해 주세요.'},400);const r=await c.env.DB.prepare('INSERT OR REPLACE INTO widget_layout SELECT id,? FROM somebody WHERE id=? AND owner=?').bind(JSON.stringify({order:b.order,hidden:b.hidden}),c.req.param('gid'),c.get('owner')).run();return r.meta.changes?c.json({ok:true}):c.json({error:'섬바디를 찾지 못했어요.'},404)});
