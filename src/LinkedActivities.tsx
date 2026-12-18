import {createContext,useContext,useState} from 'react';
import { Link, useSearchParams } from "react-router";
import { useSpace, request } from "./Shell";
import { useJournal } from "./Journal";
import { modules } from "./outis";
import { onDay, type Activity } from "./activity";
import {
  dayOf,
  dayShift,
  fresh,
  description,
  type Entry,
  type EntryData,
} from "./records";
import {savedNotice} from './SaveToast';
type EditPart=(r:Entry,save:(d:EntryData)=>Promise<void>)=>void;
export type LinkTarget={source?:Entry;a?:Activity};
export const LinkTargetContext=createContext<((target:LinkTarget)=>void)|null>(null);
import "./linked.css";
const days = ["일", "월", "화", "수", "목", "금", "토"];
const toggle = (v: number[], n: number) =>
  v.includes(n) ? v.filter((x) => x !== n) : [...v, n];
export function LinkEditor({
  gid,
  m,
  source,
  a,
  close,
}: {
  gid: string;
  m: number;
  source?: Entry;
  a?: Activity;
  close: () => void;
}) {
  const { groups, save } = useSpace(),
    { refresh } = useJournal();
  const [title, T] = useState(
      a?.title || source?.data.title || source?.data.category || "",
    ),
    [start, S] = useState(a?.start || source?.data.day || dayOf()),
    [mods, M] = useState(a?.mods || (m<0?[]:[m])),
    [week, W] = useState(a?.days || []),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const g = groups.find((x) => x.id === gid)!;
  return (
    <form
      className="link-form"
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        E("");
        try {
          await request("/activities" + (a ? "/" + a.id : ""), {
            method: a ? "PUT" : "POST",
            body: JSON.stringify({
              gid,
              title,
              start,
              days: week,
              mods,
              source: source?.id,
              rev: a?.rev,
            }),
          });
          save({ ...g, modules: [...new Set([...g.modules, ...mods])] });
          await refresh();
          savedNotice();
          close();
        } catch (e) {
          E((e as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        <legend>{a ? "활동 연결 편집" : "다른 모듈에 연결"}</legend>
        <label>
          활동 이름
          <input
            required
            maxLength={120}
            value={title}
            onChange={(e) => T(e.target.value)}
          />
        </label>
        <label>
          시작 날짜
          <input
            required
            type="date"
            value={start}
            onChange={(e) => S(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>반복 요일</legend>
          <div className="weekday">
            {days.map((n, i) => (
              <button
                key={n}
                type="button"
                aria-pressed={week.includes(i)}
                onClick={() => W(toggle(week, i))}
              >
                {n}
              </button>
            ))}
          </div>
          <small>
            {week.length
              ? "시작 날짜부터 선택한 요일마다 나타나요."
              : "요일을 선택하지 않으면 한 번만 나타나요."}
          </small>
        </fieldset>
        <fieldset>
          <legend>함께 쓸 모듈</legend>
          <div className="modchecks">
            {modules.slice(0, 7).map((n, i) => (
              <label key={n}>
                <input
                  type="checkbox"
                  checked={mods.includes(i)}
                  disabled={!a && m === i}
                  onChange={() => M(toggle(mods, i))}
                />{" "}
                {n}
              </label>
            ))}
          </div>
          <small>
            선택한 모듈은 이 섬바디에 추가돼요. 연결을 빼도 입력한 회차는
            남아요.
          </small>
        </fieldset>
        <div className="link-actions">
          <button className="solid" disabled={busy || !title.trim() || (!a&&!mods.length)}>
            {busy ? "저장 중…" : "연결 저장"}
          </button>
          <button type="button" onClick={close}>
            취소
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </form>
  );
}
export function activityUrl(a: Activity, m: number, day: string) {
  return `/module/${a.gid}/${m}?activity=${a.id}&day=${day}`;
}
function nextDate(a: Activity) {
  const today = dayOf(),
    start = today < a.start ? a.start : today;
  if (!a.days.length) return a.start;
  for (let i = 0; i < 7; i++) {
    const d = dayShift(start, i);
    if (onDay(a, d)) return d;
  }
  return start;
}
function ActivityItem({
  onEdit,
  a,
  m,
  initial,
}: {
  a: Activity;
  m: number;
  initial?: string;
  onEdit:EditPart;
}) {
  const { refresh } = useJournal(),
    [date, D] = useState(initial || nextDate(a)),
    link=useContext(LinkTargetContext)!,
    [busy, B] = useState(false),
    [error, err] = useState("");
  const o = a.occ.find((o) => o.day === date),
    linked = a.mods.includes(m),
    available = linked && (onDay(a, date) || !!o),
    part = o?.parts[m];
  async function write(done: boolean, data?: EntryData) {
    await request(`/activities/${a.id}/day/${date}`, {
      method: "PUT",
      body: JSON.stringify({ m, done, data }),
    });
    await refresh();
  }
  async function check() {
    B(true);
    err("");
    try {
      await write(!o?.done);
      savedNotice();
    } catch (e) {
      err((e as Error).message);
    } finally {
      B(false);
    }
  }
  return (
    <article className="activity-item" id={"activity-" + a.id}>
      <header>
        <strong>{a.title}</strong>
        <button onClick={() => link({a})}>연결 편집</button>
      </header>
      <small>
        {a.days.length
          ? days.filter((_, i) => a.days.includes(i)).join("·") + " 반복"
          : "한 번"}{" "}
        ·{" "}
        {a.mods.map((i) => modules[i].split("·")[0]).join(" + ") ||
          "연결 해제됨"}
      </small>
        <>
          <label>
            회차 날짜
            <input
              type="date"
              value={date}
              onChange={(e) => {
                D(e.target.value);
                err("");
              }}
            />
          </label>
          {available || o?.seen.includes(m) ? (
            <>
              <p>
                {o?.done ? "완료한 회차" : "미완료 회차"}
                {part
                  ? " · " + description(m, part)
                  : " · 이 모듈의 상세 입력 없음"}
              </p>
              {available &&
                (m === 0 || m === 3 ? (
                  <button disabled={busy} onClick={check}>
                    {o?.done ? "완료 취소" : "이 회차 완료"}
                  </button>
                ) : (
                  <button onClick={() => onEdit({id:a.id+':'+date,gid:a.gid,m,data:{...(part||fresh(m,date)),day:date,title:a.title,done:o?.done??[1,4].includes(m)}},d=>write(d.done,d))}>
                    {part ? "회차 기록 수정" : "이 회차 기록하기"}
                  </button>
                ))}
            </>
          ) : (
            <p>
              {linked
                ? "이 날짜에는 예정된 회차가 없어요."
                : "이 모듈과의 연결이 해제됐어요."}
            </p>
          )}
          {a.mods
            .filter((x) => x !== m)
            .map((x) => (
              <Link
                className="module-jump"
                key={x}
                to={activityUrl(a, x, date)}
              >
                {modules[x].split("·")[0]}에서 열기 ↗
              </Link>
            ))}
          {error && <p role="alert">{error}</p>}
        </>
    </article>
  );
}
export function ActivityPanel({ gid, m,onEdit }: { gid: string; m: number;onEdit:EditPart }) {
  const { activities } = useJournal(),
    link=useContext(LinkTargetContext)!,
    [params] = useSearchParams();
  const focus = params.get("activity"),
    list = activities
      .filter(
        (a) =>
          a.gid === gid &&
          (a.mods.includes(m) || a.occ.some((o) => o.seen.includes(m))),
      )
      .sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
  return (
    <details className="journalpanel linked" open={focus?true:undefined}>
      <summary>루틴·다른 기록과 연동하기</summary>
      <p>같은 일을 여러 곳에 적지 않아도 돼요. 함께 쓸 모듈을 골라 주세요.</p>
      <button className="solid" onClick={() => link({})}>
        새 활동 · 다른 모듈에 연결
      </button>
      {list.map((a) => (
        <ActivityItem
          key={`${a.id}:${m}:${params}`}
          a={a}
          onEdit={onEdit}
          m={m}
          initial={focus === a.id ? params.get("day") || undefined : undefined}
        />
      ))}
    </details>
  );
}
