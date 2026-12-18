// A restored workspace may bring up the API before its additive migration.
// Retry only reads, only for a known missing journal table; all other errors propagate.
const definitions=[
 'CREATE TABLE IF NOT EXISTS somebody (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, modules TEXT NOT NULL)',
 'CREATE INDEX IF NOT EXISTS somebody_owner ON somebody(owner)',
 'CREATE TABLE IF NOT EXISTS module_records(id TEXT PRIMARY KEY, gid TEXT NOT NULL REFERENCES somebody(id), m INTEGER NOT NULL CHECK(m BETWEEN 0 AND 6), payload TEXT NOT NULL)',
 'CREATE INDEX IF NOT EXISTS records_install ON module_records(gid,m)',
 'CREATE TABLE IF NOT EXISTS shared_activity(id TEXT PRIMARY KEY,gid TEXT NOT NULL REFERENCES somebody(id),source TEXT UNIQUE,title TEXT NOT NULL,start TEXT NOT NULL,days TEXT NOT NULL,mods TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 1)',
 'CREATE INDEX IF NOT EXISTS shared_group ON shared_activity(gid)',
 'CREATE TABLE IF NOT EXISTS activity_day(aid TEXT NOT NULL REFERENCES shared_activity(id),day TEXT NOT NULL,done INTEGER NOT NULL,parts TEXT NOT NULL,seen TEXT NOT NULL,PRIMARY KEY(aid,day))',
];
export async function journalRead<T>(db:D1Database,read:()=>Promise<T>):Promise<T>{
 try{return await read()}catch(error){const message=error instanceof Error?`${error.message} ${error.cause??''}`:String(error);
   if(!/no such table:\s*(?:main\.)?(somebody|module_records|shared_activity|activity_day)\b/i.test(message))throw error;
   await db.batch(definitions.map(q=>db.prepare(q)));return read();
 }
}
