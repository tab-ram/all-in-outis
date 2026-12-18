-- 배포 때 BAZE 가 이 파일을 D1 에 적용한다. 바꿀 때는 기존 표를 지우지 말고 더하기만 한다.
CREATE TABLE IF NOT EXISTS somebody (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, modules TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS somebody_owner ON somebody(owner);
CREATE TABLE IF NOT EXISTS clip_note(id TEXT PRIMARY KEY,gid TEXT NOT NULL REFERENCES somebody(id),title TEXT NOT NULL,memo TEXT NOT NULL,summary TEXT,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS clip_note_gid ON clip_note(gid);
CREATE TABLE IF NOT EXISTS clip_track(id TEXT PRIMARY KEY,note TEXT NOT NULL REFERENCES clip_note(id),name TEXT NOT NULL,job TEXT,transcript TEXT, state TEXT NOT NULL DEFAULT 'local');
CREATE INDEX IF NOT EXISTS clip_track_note ON clip_track(note);
CREATE TABLE IF NOT EXISTS ai_meter(id INTEGER PRIMARY KEY,owner TEXT NOT NULL,kind TEXT NOT NULL,tokens INTEGER,credits REAL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS ai_meter_owner ON ai_meter(owner,created);
CREATE TABLE IF NOT EXISTS personal_connection(owner TEXT NOT NULL,provider TEXT NOT NULL,iv BLOB NOT NULL,cipher BLOB NOT NULL,tail TEXT NOT NULL,PRIMARY KEY(owner,provider));
CREATE TABLE IF NOT EXISTS catalog_admin(space TEXT PRIMARY KEY, owner TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS catalog_version(space TEXT NOT NULL, pkg TEXT NOT NULL, version TEXT NOT NULL, spec TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT NOT NULL DEFAULT '', PRIMARY KEY(space,pkg,version));
CREATE TABLE IF NOT EXISTS catalog_install(id TEXT PRIMARY KEY,gid TEXT NOT NULL REFERENCES somebody(id),space TEXT NOT NULL,pkg TEXT NOT NULL,version TEXT NOT NULL,grants TEXT NOT NULL,UNIQUE(gid,space,pkg),FOREIGN KEY(space,pkg,version) REFERENCES catalog_version(space,pkg,version));
CREATE TABLE IF NOT EXISTS catalog_entry(id TEXT PRIMARY KEY,installation TEXT NOT NULL REFERENCES catalog_install(id),payload TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS catalog_entries_install ON catalog_entry(installation);
CREATE TABLE IF NOT EXISTS catalog_report(id TEXT PRIMARY KEY,space TEXT NOT NULL,pkg TEXT NOT NULL,version TEXT NOT NULL,message TEXT NOT NULL,owner TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS module_records(id TEXT PRIMARY KEY, gid TEXT NOT NULL REFERENCES somebody(id), m INTEGER NOT NULL CHECK(m BETWEEN 0 AND 6), payload TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS records_install ON module_records(gid,m);
CREATE TABLE IF NOT EXISTS rate_limit (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

-- 소유자가 /admin 에서 바꾸는 값(src/content.ts 의 settings). value 는 JSON. 없으면 content.ts 의 기본값.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT
);

-- _base 의 /admin 견본이 쓰는 문의 표. 새 템플릿은 자기 표로 바꾸거나 지운다(아직 배포 전일 때만).
CREATE TABLE IF NOT EXISTS inquiry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  assignee TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE TABLE IF NOT EXISTS chat_allowance(owner TEXT NOT NULL, provider TEXT NOT NULL, note TEXT NOT NULL, checked TEXT NOT NULL, PRIMARY KEY(owner,provider));
CREATE TABLE IF NOT EXISTS somebody_look(gid TEXT PRIMARY KEY REFERENCES somebody(id), look TEXT NOT NULL, color TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shared_activity(id TEXT PRIMARY KEY,gid TEXT NOT NULL REFERENCES somebody(id),source TEXT UNIQUE,title TEXT NOT NULL,start TEXT NOT NULL,days TEXT NOT NULL,mods TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS shared_group ON shared_activity(gid);
CREATE TABLE IF NOT EXISTS activity_day(aid TEXT NOT NULL REFERENCES shared_activity(id),day TEXT NOT NULL,done INTEGER NOT NULL,parts TEXT NOT NULL,seen TEXT NOT NULL,PRIMARY KEY(aid,day));
CREATE TABLE IF NOT EXISTS dashboard_layout(owner TEXT PRIMARY KEY,cards TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS widget_layout(gid TEXT PRIMARY KEY REFERENCES somebody(id),layout TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS circuit_routine(id TEXT PRIMARY KEY,gid TEXT NOT NULL REFERENCES somebody(id) ON DELETE CASCADE,name TEXT NOT NULL,moves TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS circuit_by_group ON circuit_routine(gid);
CREATE TABLE IF NOT EXISTS circuit_round(id TEXT PRIMARY KEY,routine TEXT NOT NULL REFERENCES circuit_routine(id) ON DELETE CASCADE,day TEXT NOT NULL,number INTEGER NOT NULL,moves TEXT NOT NULL,UNIQUE(routine,day,number));
CREATE INDEX IF NOT EXISTS circuit_by_day ON circuit_round(day,routine);
CREATE TABLE IF NOT EXISTS task_project(id TEXT PRIMARY KEY,gid TEXT NOT NULL REFERENCES somebody(id) ON DELETE CASCADE,title TEXT NOT NULL,start TEXT NOT NULL,due TEXT NOT NULL,steps TEXT NOT NULL,done INTEGER NOT NULL,history TEXT NOT NULL,rev INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS project_group ON task_project(gid);
CREATE TABLE IF NOT EXISTS exercise_favorite(id TEXT PRIMARY KEY,gid TEXT NOT NULL REFERENCES somebody(id) ON DELETE CASCADE,name TEXT NOT NULL,unit TEXT NOT NULL,UNIQUE(gid,name,unit));
