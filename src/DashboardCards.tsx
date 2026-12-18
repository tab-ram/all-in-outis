import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  ArrowDown,
  ArrowUp,
  Settings2,
  Plus,
  ChevronRight,
} from "lucide-react";
import { useJournal, Loaded } from "./Journal";
import { useSpace, request } from "./Shell";
import {
  cardDefaults,
  onDay,
  range,
  uniqueDays,
  type Activity,
  type Card,
} from "./activity";
import { dayOf, dayShift, fresh, type Entry } from "./records";
import { modules, type Somebody } from "./outis";
import "./cards.css";
const periods = {
    today: "오늘",
    week: "이번 주",
    month: "이번 달",
    all: "전체 기간",
  },
  filters = {
    all: "기록한 회차",
    open: "미완료",
    done: "완료",
    next: "다가오는 일정",
  };
export function selectRows(
  c: Card,
  rows: Entry[],
  activities: Activity[],
  groups: Somebody[],
  now: Date,
) {
  const today = dayOf(now),
    [from, to] = range(c.period, today);
  const enabled = new Map(groups.map((g) => [g.id, g.modules]));
  const match = (r: Entry) =>
    (!c.gid || r.gid === c.gid) &&
    (c.m === -1 || r.m === c.m) &&
    (!c.aid || c.aid === r.aid) &&
    (c.period === "all" || (r.data.day >= from && r.data.day <= to));
  const result = rows
    .filter(match)
    .map((r) => ({
      ...r,
      data: { ...r.data, done: r.aid || r.m === 0 ? r.data.done : r.m!==5 },
    }));
  if (c.filter === "open" || c.filter === "done") {
    for (const a of activities) {
      if ((c.gid && a.gid !== c.gid) || (c.aid && a.id !== c.aid)) continue;
      const add = (day: string, done: boolean, ms: number[]) => {
        const m = c.m >= 0 ? c.m : ms[0];
        if (ms.includes(m) && m !== undefined) {
          const r: Entry = {
            id: a.id + ":" + day + ":" + m,
            aid: a.id,
            gid: a.gid,
            m,
            data: { ...fresh(m, day), title: a.title, done },
          };
          if (match(r)) result.push(r);
        }
      };
      for (const o of a.occ) add(o.day, o.done, o.seen);
      if (c.filter === "open") {
        const known = new Set(a.occ.map((o) => o.day)),
          start = c.period === "all" ? today : from,
          end = c.period === "all" ? dayShift(today, 6) : to;
        for (let d = start; d <= end; d = dayShift(d, 1))
          if (onDay(a, d) && !known.has(d))
            add(
              d,
              false,
              a.mods.filter((m) => enabled.get(a.gid)?.includes(m)),
            );
      }
    }
  }
  const ok = result.filter(
    (r) =>
      c.filter === "all" ||
      (c.filter === "done" && r.data.done) ||
      (c.filter === "open" &&
        !r.data.done &&
        enabled.get(r.gid)?.includes(r.m)) ||
      (c.filter === "next" &&
        enabled.get(r.gid)?.includes(5) && !r.data.done &&
        r.m === 5 &&
        r.data.time &&
        r.data.day + r.data.time >= today + now.toTimeString().slice(0, 5)),
  );
  return uniqueDays(
    ok.sort((a, b) =>
      c.filter === "next"
        ? (a.data.day + a.data.time).localeCompare(b.data.day + b.data.time)
        : c.filter === "open"
          ? a.data.day.localeCompare(b.data.day)
          : b.data.day.localeCompare(a.data.day),
    ),
  );
}
function CardView({ card: c, now }: { card: Card; now: Date }) {
  const { rows, activities } = useJournal(),
    { groups } = useSpace();
  const items = selectRows(c, rows, activities, groups, now),
    label = periods[c.period] + " · " + filters[c.filter];
  return (
    <article className="data-card" data-kind={c.id}>
      <header>
        <small>{label}</small>
        <h2>{c.name}</h2>
      </header>
      <Loaded>
        {c.view === "count" ? (
          <strong className="card-total">
            {items.length.toLocaleString()}
            <small>회</small>
          </strong>
        ) : items.length ? (
          <ul>
            {items.slice(0, c.filter === "next" ? 1 : 5).map((r) => {
              const g = groups.find((g) => g.id === r.gid);
              return (
                <li key={r.id}>
                  <Link
                    to={
                      g?.modules.includes(r.m)
                        ? `/module/${r.gid}/${r.m}` +
                          (r.aid
                            ? `?activity=${r.aid}&day=${r.data.day}#activity-${r.aid}`
                            : "")
                        : "/archive"
                    }
                  >
                    <span>
                      <b>{r.data.title || r.data.category}</b>
                      <small>
                        {r.data.day}
                        {r.m === 5 ? " " + r.data.time : ""} · {g?.name}
                      </small>
                    </span>
                    <ChevronRight size={15} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p>
            {c.filter === "open"
              ? "남은 활동이 없어요."
              : c.filter === "next"
                ? "예정된 일정이 없어요."
                : "조건에 맞는 기록이 없어요."}
          </p>
        )}
      </Loaded>
      {c.filter === "open" && c.period === "all" && (
        <small>아직 입력하지 않은 반복 회차는 앞으로 7일까지 표시해요.</small>
      )}
    </article>
  );
}
export function Editor({
  initial,
  close,
  saved,
  definitions=false,
}: {
  definitions?:boolean;
  initial: Card[];
  close: () => void;
  saved: (v: Card[]) => void;
}) {
  const [cards, C] = useState(initial),
    [open, O] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const { groups } = useSpace();
  const change = (id: string, p: Partial<Card>) =>
    C((list) => list.map((c) => (c.id === id ? { ...c, ...p } : c)));
  function move(i: number, j: number) {
    const out = cards.slice();
    [out[i], out[j]] = [out[j], out[i]];
    C(out);
  }
  async function save() {
    B(true);
    E("");
    try {
      saved(
        await request("/dashboard", {
          method: "PUT",
          body: JSON.stringify(cards),
        }),
      );
    } catch (e) {
      E((e as Error).message);
      B(false);
    }
  }
  return (
    <section className="layout-edit" aria-label="대시보드 편집">
      <h2>{definitions?'맞춤 카드 관리':'대시보드 편집'}</h2>
      <p>{definitions?'카드에 모을 기록을 정하세요. 위젯 편집에서 표시 여부와 순서를 선택해요.':'어떤 기록을 어떤 순서로 볼지 정해요. 카드를 빼도 기록은 남아요.'}</p>
      <fieldset disabled={busy}>
        {cards.map((c, i) => (
          <article className="card-settings" key={c.id}>
            <div className="card-controls">
              <button
                className="config-name"
                aria-expanded={open === c.id}
                onClick={() => O(open === c.id ? "" : c.id)}
              >
                {c.name || "이름 없는 카드"} · 설정
              </button>
              {!definitions&&<><button
                aria-label={c.name + " 위로"}
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={15} />
              </button>
              <button
                aria-label={c.name + " 아래로"}
                disabled={i === cards.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={15} />
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={c.hidden}
                  onChange={(e) => change(c.id, { hidden: e.target.checked })}
                />{" "}
                숨기기
              </label></>}
            </div>
            {open === c.id && (
              <div className="card-fields">
                <label>
                  카드 이름
                  <input
                    maxLength={80}
                    value={c.name}
                    onChange={(e) => change(c.id, { name: e.target.value })}
                  />
                </label>
                <label>
                  섬바디
                  <select
                    aria-label="섬바디"
                    value={c.gid}
                    onChange={(e) =>
                      change(c.id, { gid: e.target.value, aid: "" })
                    }
                  >
                    <option value="">전체 섬바디</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  기록 모듈
                  <select
                    aria-label="기록 모듈"
                    value={c.m}
                    onChange={(e) =>
                      change(c.id, {
                        m: +e.target.value,
                        aid: "",
                        filter: c.filter === "next" ? "all" : c.filter,
                      })
                    }
                  >
                    <option value={-1}>모든 기본 모듈</option>
                    {modules.slice(0, 7).map((n, i) => (
                      <option key={n} value={i}>
                        {i===1?'이전 운동 기록':i===3?'이전 습관 기록':n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  기간
                  <select
                    aria-label="기간"
                    value={c.period}
                    onChange={(e) =>
                      change(c.id, { period: e.target.value as Card["period"] })
                    }
                  >
                    {Object.entries(periods).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  집계 대상
                  <select
                    aria-label="집계 대상"
                    value={c.filter}
                    onChange={(e) =>
                      change(c.id, { filter: e.target.value as Card["filter"] })
                    }
                  >
                    {Object.entries(filters)
                      .filter(([k]) => k !== "next" || c.m === -1 || c.m === 5)
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  표시 방식
                  <select
                    aria-label="표시 방식"
                    value={c.view}
                    onChange={(e) =>
                      change(c.id, { view: e.target.value as Card["view"] })
                    }
                  >
                    <option value="list">목록</option>
                    <option value="count">횟수</option>
                  </select>
                </label>
                <button
                  className="remove-card"
                  onClick={() => C(cards.filter((v) => v.id !== c.id))}
                >
                  카드 빼기
                </button>
              </div>
            )}
          </article>
        ))}
        <div className="card-controls">
          <button
            disabled={cards.length >= 40}
            onClick={() => {
              const c = {
                ...cardDefaults[2],
                id: crypto.randomUUID(),
                name: "새 카드",
              };
              C([...cards, c]);
              O(c.id);
            }}
          >
            <Plus size={14} /> 카드 추가
          </button>
          <button className="solid" onClick={save}>
            {definitions?'카드 설정 저장':'배치 저장'}
          </button>
          <button onClick={close}>취소</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </section>
  );
}
export default function DashboardCards({ now }: { now: Date }) {
  const [cards, C] = useState<Card[] | null>(null),
    [edit, E] = useState(false),
    [error, F] = useState("");
  async function load() {
    F("");
    try {
      C(await request("/dashboard"));
    } catch (e) {
      F((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <section className="my-cards">
      <div className="cards-head">
        <h2>나의 기록판</h2>
        {cards && !edit && (
          <button onClick={() => E(true)}>
            <Settings2 size={15} /> 대시보드 편집
          </button>
        )}
      </div>
      {error ? (
        <p role="alert">
          {error} <button onClick={load}>다시 시도</button>
        </p>
      ) : !cards ? (
        <p>배치를 불러오는 중…</p>
      ) : edit ? (
        <Editor
          initial={cards}
          close={() => E(false)}
          saved={(v) => {
            C(v);
            E(false);
          }}
        />
      ) : (
        <div className="cards-grid">
          {cards
            .filter((c) => !c.hidden)
            .map((c) => (
              <CardView key={c.id} card={c} now={now} />
            ))}
          {cards.every((c) => c.hidden) && (
            <p>대시보드 편집에서 보고 싶은 카드를 추가해 주세요.</p>
          )}
        </div>
      )}
    </section>
  );
}
