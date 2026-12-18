import ExternalArchive from "./ExternalArchive";
import Report from './Report';
import EraseButton from './EraseButton';
import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ChevronRight } from "lucide-react";
import ModuleIcon from './ModuleIcon';
import { modules, type Somebody } from "./outis";
import { useSpace } from "./Shell";
import { Loaded, useJournal } from "./Journal";
import EntryForm from "./EntryForm";
import QuickEntry from './QuickEntry';
import {uniqueDays} from './activity';
import { dayOf, dayShift, exercise, fmt, unit, description, summary, type Entry } from "./records";
function Rows({ list, locked = false,onEdit }: { list: Entry[]; locked?: boolean;onEdit?:(r:Entry)=>void }) {
  const { remove, write } = useJournal();
  const [edit, set] = useState(""),
    [del, ask] = useState(""),
    [error, err] = useState(""),
    [busy, b] = useState(false);
  async function action(fn: () => Promise<void>) {
    b(true);
    err("");
    try {
      await fn();
      ask("");
    } catch (e) {
      err((e as Error).message);
    } finally {
      b(false);
    }
  }
  return (
    <div>
      {list.map((r) => (
        <div className="record" key={r.id}>
          {edit === r.id ? (
            <EntryForm gid={r.gid} m={r.m} entry={r} close={() => set("")} />
          ) : (
            <>
              <div className="recordtext">
                <small>{r.data.day}</small>
                <b>{r.data.title || r.data.category}</b>
                <span>{r.m === 2 ? r.data.body || "본문 없음" : description(r.m, r.data)}</span>
              </div>
              {!locked && !r.aid && (
                <div className="rowactions">
                  {r.m === 0 && (
                    <label className="tick">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={r.data.done}
                        onChange={() =>
                          action(() => write(r.gid, r.m, { ...r.data, done: !r.data.done }, r.id))
                        }
                      />
                      완료
                    </label>
                  )}
                  <button
                    disabled={busy}
                    onClick={() => {
                      if(onEdit)onEdit(r);else set(r.id);
                      ask("");
                    }}
                  >
                    수정
                  </button>
                  {del !== r.id ? (
                    <button disabled={busy} onClick={() => ask(r.id)}>
                      삭제
                    </button>
                  ) : (
                    <>
                      <button
                        disabled={busy}
                        className="error"
                        onClick={() => action(() => remove(r))}
                      >
                        영구 삭제
                      </button>
                      <button onClick={() => ask("")}>취소</button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ))}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
export function InlineModule({ g, m }: { g: Somebody; m: number }) {
  const rows = useJournal().rows.filter((r) => r.gid === g.id && r.m === m);
  const latest=rows.reduce<Entry|undefined>((best,r)=>!best||r.data.day>best.data.day?r:best,undefined)?.data;
  return (
    <section className="install">
      <Link className="module" to={`/module/${g.id}/${m}`}>
        <ModuleIcon m={m}/>
        <b>{modules[m]}</b>
        <ChevronRight size={16} />
      </Link>
      <Loaded>
        {latest ? <div className="last-entry"><div><time dateTime={latest.day}>{latest.day}</time><p>{latest.title || latest.category}{m===1 && <small> · {latest.kind}</small>}</p></div><strong>{m===1?`${fmt(exercise(latest))}${unit(latest)}`:m===4?`${fmt(+latest.amount)}분`:m===6?`${latest.kind} ${fmt(+latest.amount)}원`:m===5?latest.time:m===0?(latest.done?'완료':'미완료'):m===3?'수행':latest.body.split('\n')[0]}</strong></div>:null}
        {(!latest||![1,2].includes(m))&&<p className="synopsis">{summary(m, rows)}</p>}
        <QuickEntry gid={g.id} m={m}/>
        <details><summary>상세 입력</summary><EntryForm gid={g.id} m={m}/></details>
        {rows.length > 0 && (
          <details>
            <summary>최근 기록 보기</summary>
            <Rows list={rows.slice(0, 3)} />
          </details>
        )}
      </Loaded>
    </section>
  );
}
function Trends({ m, rows }: { m: number; rows: Entry[] }) {
  const [end, setEnd] = useState(dayOf()),
    start = dayShift(end, -6);
  const days = Array.from({ length: 7 }, (_, i) => dayShift(start, i));
  const groups = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const d = r.data;
    if (d.day < start || d.day > end) continue;
    const label =
      m === 1
        ? unit(d)
        : m === 4
          ? "분"
          : m === 6
            ? `${d.kind} (원)`
            : m === 0
              ? "완료 (개)"
              : "건";
    const n = m === 1 ? exercise(d) : m === 4 || m === 6 ? +d.amount : m === 0 ? Number(d.done) : 1;
    const series = groups.get(label) || new Map<string, number>();
    series.set(d.day, (series.get(d.day) || 0) + n);
    groups.set(label, series);
  }
  return (
    <section className="journalpanel">
      <h2>기간별 추세</h2>
      <div className="weeknav">
        <button onClick={() => setEnd(dayShift(end, -7))}>이전 주</button>
        <small>
          {start} ~ {end}
        </small>
        <button onClick={() => setEnd(dayShift(end, 7))}>다음 주</button>
      </div>
      {!groups.size ? (
        <p>이 기간에 기록을 입력하면 그래프가 나타나요.</p>
      ) : (
        [...groups].map(([u, series]) => (
          <figure key={u}>
            <figcaption>{u}</figcaption>
            <div className="bars">
              {days.map((day) => {
                const n = series.get(day);
                return (
                  <div key={day}>
                    <small>{n === undefined ? "—" : fmt(n)}</small>
                    <i
                      style={{
                        height:
                          n === undefined
                            ? 0
                            : Math.max(1, (n / Math.max(...series.values(), 1)) * 58),
                      }}
                    />
                    <span>{day.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          </figure>
        ))
      )}
    </section>
  );
}
function Calendar({ rows,selected,pick,onEdit }: { rows: Entry[];selected:string;pick:(day:string)=>void;onEdit:(r:Entry)=>void }) {
  const d = new Date((selected||dayOf()) + "T12:00"),
    y = d.getFullYear(),
    mo = d.getMonth(),
    offset = new Date(y, mo, 1).getDay(),
    count = new Date(y, mo + 1, 0).getDate();
  const selectedRows = rows
    .filter((r) => r.data.day === selected)
    .sort((a, b) => a.data.time.localeCompare(b.data.time));
  return (
    <section className="journalpanel">
      <div className="weeknav">
        <button onClick={() => pick(dayOf(new Date(y, mo - 1, 1)))}>이전 달</button>
        <h2>
          {y}년 {mo + 1}월
        </h2>
        <button onClick={() => pick(dayOf(new Date(y, mo + 1, 1)))}>다음 달</button>
      </div>
      <div className="cal">
        {"일월화수목금토".split("").map((v) => (
          <small key={v}>{v}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={"s" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = dayOf(new Date(y, mo, i + 1)),
            marked = rows.some((r) => r.data.day === day);
          return (
            <button
              key={i}
              aria-label={`${day}${marked ? " 일정 있음" : ""}`}
              aria-pressed={day === selected}
              onClick={() => pick(day)}
            >
              {i + 1}
              {marked && <b>•</b>}
            </button>
          );
        })}
      </div>
      <h3>{selected} 일정</h3>
      {selectedRows.length ? <Rows list={selectedRows} onEdit={onEdit}/> : <p>이날 등록한 일정이 없어요.</p>}
    </section>
  );
}
export function ModuleDetail() {
  const { id, m: ms } = useParams(),
    key=id+':'+ms;
  return <Detail key={key}/>;
}
function Detail(){
  const {id,m:ms}=useParams(),
    m = Number(ms),
    { groups } = useSpace(),
    g = groups.find((x) => x.id === id),
    all = useJournal().rows,
    rows = all.filter((r) => r.gid === id && r.m === m);
  const [editing,E]=useState<Entry>(),[day,D]=useState(dayOf()),[part,P]=useState<((d:Entry['data'])=>Promise<void>)>();
  function focusEditor(){const el=document.getElementById('record-editor');el?.scrollIntoView({block:'start'});el?.focus({preventScroll:true})}
  function edit(r:Entry,savePart?:typeof part){E(r);D(r.data.day);P(()=>savePart);focusEditor()}
  function clear(){E(undefined);P(undefined);D(dayOf())}
  if (!g || !g.modules.includes(m))
    return (
      <p>
        활성 모듈을 찾지 못했어요. <Link to="/">목록으로</Link>
      </p>
    );
  return (
    <>
      <Link className="back" to={'/?space='+g.id}>
        <ArrowLeft size={16} />
        대시보드로 돌아가기
      </Link>
      <div className="pagehead">
        <h1>{modules[m]}</h1>
      </div>
      <Loaded>
        <section className="journalpanel" id="record-editor" tabIndex={-1}>
          <h2>{editing?'기록 수정':'새 기록'}{part&&' · '+editing?.data.title}</h2>
          {(m===5||part)&&<p>{day} 기록</p>}
          <EntryForm key={editing?editing.id+':'+editing.data.day:'new'} gid={g.id} m={m} initialDay={day} onDay={part?undefined:D} entry={editing} close={editing?clear:undefined} savePart={part}/>
        </section>
        <section className="journalpanel">
          <h2>최근 기록</h2>
          {rows.length ? <Rows list={rows} onEdit={edit}/> : <p>위 입력칸에서 첫 기록을 남겨 보세요.</p>}
          {rows.some(r=>!r.aid)&&<EraseButton kind="list" gid={g.id} m={m}/>}
        </section>
        {m===5&&<Calendar selected={day} rows={rows} onEdit={edit} pick={v=>{if(part)clear();D(v);document.getElementById('record-editor')?.scrollIntoView()}}/>}
        <Trends m={m} rows={rows}/>
      </Loaded>
    </>
  );
}
export function JournalArchive() {
  const { groups } = useSpace(),
    { rows } = useJournal();
  const [filter, set] = useState("");
  const shown = uniqueDays(rows)
    .filter((r) => !filter || r.gid === filter)
    .sort((a, b) => b.data.day.localeCompare(a.data.day));
  return (
    <>
      <div className="pagehead">
        <h1>아카이브</h1>
        <p>SOMEBODY의 기록을 날짜순으로 확인해요.</p>
      </div>
      <Loaded>
        <section className="journalpanel">
          <label>
            SOMEBODY{" "}
            <select aria-label="SOMEBODY" value={filter} onChange={(e) => set(e.target.value)}>
              <option value="">전체 SOMEBODY</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <Report filter={filter}/>
          {!shown.length ? (
            <p>그 밖의 기본 기록은 아직 없어요.</p>
          ) : (
            shown.map((r) => {
              const g = groups.find((g) => g.id === r.gid);
              if (!g) return null;
              const active = g.modules.includes(r.m);
              return (
                <article className="archrow" key={r.id}>
                  {(r.m===1||r.m===3)?<b>{g.name} / 이전 {r.m===1?'운동':'습관'} 기록</b>:<Link to={active ? `/module/${g.id}/${r.m}` : `/edit/${g.id}`}>
                    {g.name} / {modules[r.m]} · {active ? "상세 보기" : "비활성 · 편집에서 복구"}
                  </Link>}
                  <Rows list={[r]} locked={!active||r.m===1||r.m===3} />
                </article>
              );
            })
          )}
        </section>
        <ExternalArchive gid={filter} />
      </Loaded>
    </>
  );
}
