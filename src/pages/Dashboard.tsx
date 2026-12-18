import { useEffect, useState } from "react";
import { Link, useSearchParams, useParams } from "react-router";
import {
  Plus,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  LayoutGrid,
} from "lucide-react";
import { useSpace, request } from "../Shell";
import { useJournal } from "../Journal";
import { useLibrary } from "../LibraryData";
import { type Card, cardDefaults } from "../activity";
import { selectRows, Editor as CardEditor } from "../DashboardCards";
import { dayOf, exercise, fmt, unit, type Entry } from "../records";
import { Pixel, Closet } from "../Pixel";
import ModuleIcon from "../ModuleIcon";
import EraseButton from '../EraseButton';
import {visibleName} from '../circuit-model';
import "./widgets.css";
const names = [
  "할 일",
  "운동",
  "메모",
  "루틴",
  "공부 시간",
  "일정",
  "수입·지출",
  "클립클립",
  "크로스필드",
  "AI 사용량",
  "외부 자산",
];
type Layout = { order: string[]; hidden: string[] };
type Widget = {
  key: string;
  m: number;
  name: string;
  line: string;
  url: string;
};
type Meta = {
  projects:import('../project-model').Project[];
  totals:Record<string,number>;
  layouts: Record<string, Layout>;
  notes: Record<string, number>;
  calls: number;
};
const back = (gid: string) => "/?space=" + encodeURIComponent(gid);
function moduleLine(
  m: number,
  rows: Entry[],
  today: string,
  remaining: number,
  notes: number,
  calls: number,
) {
  const list = rows.filter((r) => r.m === m),
    ds = list.filter((r) => r.data.day === today),
    latest = ds[0]?.data;
  switch (m) {
    case 0:
      return `오늘 남은 할 일 ${remaining}개`;
    case 1:
      return latest
        ? `${latest.title} ${fmt(exercise(latest))}${unit(latest)}`
        : "오늘 운동 기록 없음";
    case 2:
      return (
        list.find((r) => r.data.day <= today)?.data.title || "아직 메모 없음"
      );
    case 3:
      return `오늘 수행 ${ds.filter((r) => !r.aid || r.data.done).length}회`;
    case 4:
      return `오늘 ${fmt(ds.reduce((n, r) => n + +r.data.amount, 0))}분`;
    case 5:
      return ds.length
        ? `오늘 ${ds.length}개 · ${[...ds].sort((a, b) => a.data.time.localeCompare(b.data.time))[0].data.title}`
        : "오늘 일정 없음";
    case 6: {
      const n = ds.reduce(
        (s, r) => s + (r.data.kind === "수입" ? 1 : -1) * Number(r.data.amount),
        0,
      );
      return `오늘 ${n > 0 ? "+" : ""}${fmt(n)}원`;
    }
    case 7:
      return `내 노트 ${notes}개`;
    case 8:
      return "환율·공시 브리핑";
    case 9:
      return `내 최근 7일 호출 ${fmt(calls)}회`;
    default:
      return "계정 연결 대기";
  }
}
function useConfig() {
  const today=dayOf();
  const [meta, M] = useState<Meta>(),
    [cards, C] = useState<Card[]>([]),
    [error, E] = useState(""),
    [tick, T] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([request("/widgets"), request("/dashboard"),request('/circuits/totals/'+today),request('/projects')])
      .then(([m, c, totals, projects]) => {
        if (live) {
          M({...m,totals,projects});
          C(c);
          E("");
        }
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [tick,today]);
  return {
    meta,
    cards,
    error,
    setMeta: M,
    setCards: C,
    retry: () => T((t) => t + 1),
  };
}
function ordered(ws: Widget[], l?: Layout) {
  const dict = new Map(ws.map((w) => [w.key, w]));
  return [...new Set([...(l?.order || []), ...dict.keys()])]
    .map((k) => dict.get(k))
    .filter((w): w is Widget => !!w);
}
const hiddenBy = (w: Widget, l?: Layout) =>
  l?.order.includes(w.key) ? l.hidden.includes(w.key) : w.key.startsWith("c:");
export default function Dashboard() {
  const { groups } = useSpace(),
    { data: library, error: libError, refresh: libRetry } = useLibrary(),
    journal = useJournal(),
    config = useConfig();
  const [params, P] = useSearchParams(),
    [now, N] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => N(new Date()), 60000);
    return () => clearInterval(id);
  }, []);
  const g =
    groups.find((x) => x.id === params.get("space")) ||
    groups.find((x) => x.id === sessionStorage.getItem("outis.widget.space")) ||
    groups[0];
  useEffect(() => {
    if (g) sessionStorage.setItem("outis.widget.space", g.id);
  }, [g?.id]);
  const today = dayOf(now),
    edit = params.get("edit") === "1",
    l = g && config.meta?.layouts[g.id];
  let widgets: Widget[] = [];
  if (g && config.meta) {
    const rs = journal.rows.filter((r) => r.gid === g.id);
    const remaining = selectRows(
      { ...cardDefaults[0], gid: g.id },
      rs,
      journal.activities,
      groups,
      now,
    ).length;
    widgets = [...new Set(g.modules.filter(m=>m<7).map(m=>m===3?1:m))].map((m) => ({
      key: "m:" + m,
      m,
      name: visibleName[m]||names[m],
      line: m===0?`진행할 일 ${remaining+config.meta!.projects.filter(p=>p.gid===g.id&&!p.done&&p.start<=today).length}개`:m===1?`오늘 ${config.meta!.totals[g.id]||0}세트`:moduleLine(
        m,
        rs,
        today,
        remaining,
        config.meta!.notes[g.id] || 0,
        config.meta!.calls,
      ),
      url: `/module/${g.id}/${m}`,
    }));
    for (const i of library?.installs.filter((i) => i.gid === g.id) || [])
      widgets.push({
        key: "x:" + i.id,
        m: -1,
        name: i.spec.name,
        line: `설치 버전 ${i.spec.version}`,
        url: "/installed/" + i.id,
      });
    for (const c of config.cards.filter((c) => !c.gid || c.gid === g.id)) {
      const items = selectRows(
        { ...c, gid: g.id },
        rs,
        journal.activities,
        groups,
        now,
      );
      widgets.push({
        key: "c:" + c.id,
        m: c.m,
        name: c.name,
        line:
          c.view === "count"
            ? `${items.length}회`
            : items[0]?.data.title ||
              items[0]?.data.category ||
              "조건에 맞는 기록 없음",
        url: `/widget/${g.id}/${c.id}`,
      });
    }
  }
  const sorted = ordered(widgets.filter(w=>!(w.key.startsWith('m:')&&w.m>=8)), l),
    visible = sorted.filter((w) => !hiddenBy(w, l));
  const exit = () => P(g ? { space: g.id } : {}, { replace: true });
  return (
    <div className="workspace-widgets">
      <h1 className="sr-only">워크스페이스</h1>
      <header className="widget-toolbar">
        <time dateTime={today}>
          {now.toLocaleDateString("ko-KR", {
            month: "long",
            day: "numeric",
            weekday: "long",
          })}
        </time>
        <div>
          <Link to="/new">
            <Plus size={15} /> SOMEBODY 만들기
          </Link>
          {g && !edit && (
            <button onClick={() => P({ space: g.id, edit: "1" })}>
              <SlidersHorizontal size={15} /> 편집
            </button>
          )}
        </div>
      </header>
      {(!g||edit)&&<EraseButton kind="personal"/>}
      {g && (
        <nav className="somebody-strip" aria-label="섬바디 선택">
          {groups.map((x) => (
            <button
              key={x.id}
              aria-pressed={g.id === x.id}
              onClick={() => P({ space: x.id }, { replace: true })}
            >
              <Pixel look={x.look} color={x.color} />
              <span>{x.name}</span>
            </button>
          ))}
        </nav>
      )}
      {!g ? (
        <div className="widget-empty">
          <Pixel />
          <h2>첫 섬바디를 만들어 보세요</h2>
          <p>기록하고 싶은 모듈을 골라 나만의 공간을 조립해요.</p>
          <Link to="/new">섬바디 만들기 →</Link>
        </div>
      ) : config.error || journal.error || libError ? (
        <p role="alert">
          {config.error || journal.error || libError}{" "}
          <button
            onClick={() => {
              config.retry();
              journal.retry();
              void libRetry();
            }}
          >
            다시 시도
          </button>
        </p>
      ) : !config.meta || journal.loading || !library ? (
        <p role="status">위젯을 불러오는 중…</p>
      ) : edit ? (
        <LayoutEditor
          key={g.id}
          gid={g.id}
          list={sorted}
          layout={l}
          cards={config.cards}
          onCards={config.setCards}
          close={exit}
          saved={(v) => {
            config.setMeta({
              ...config.meta!,
              layouts: { ...config.meta!.layouts, [g.id]: v },
            });
            exit();
          }}
        />
      ) : visible.length ? (
        <section className="widget-grid" aria-label={g.name + " 위젯"}>
          {visible.map((w) => (
            <Link className="home-widget" key={w.key} to={w.url}>
              <div className="widget-label"><ModuleIcon m={w.m}/><h2>{w.name}</h2></div>
              <p title={w.line}>{w.line}</p>
            </Link>
          ))}
        </section>
      ) : (
        <div className="widget-empty">
          <LayoutGrid />
          <h2>표시할 위젯이 없어요</h2>
          <button onClick={() => P({ space: g.id, edit: "1" })}>
            편집에서 위젯 선택
          </button>
        </div>
      )}
    </div>
  );
}

function LayoutEditor({
  gid,
  list,
  layout,
  cards,
  onCards,
  close,
  saved,
}: {
  gid: string;
  list: Widget[];
  layout?: Layout;
  cards: Card[];
  onCards: (c: Card[]) => void;
  close: () => void;
  saved: (l: Layout) => void;
}) {
  const { groups } = useSpace(),
    g = groups.find((x) => x.id === gid)!;
  const [keys, K] = useState(list.map((w) => w.key)),
    [hidden, H] = useState(
      list.filter((w) => hiddenBy(w, layout)).map((w) => w.key),
    ),
    [closet, A] = useState(false),
    [custom, C] = useState(false),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const dict = new Map(list.map((w) => [w.key, w]));
  const order = [...new Set([...keys, ...dict.keys()])].filter((k) =>
    dict.has(k),
  );
  function move(i: number, j: number) {
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    K(next);
  }
  async function save() {
    B(true);
    try {
      const dormant=(layout?.order||[]).filter(k=>/^m:(3|7|8|9|10)$/.test(k));
      const v = { order:[...order,...dormant], hidden:[...hidden.filter(k=>dict.has(k)),...dormant.filter(k=>layout?.hidden.includes(k))] };
      await request("/widgets/" + gid, {
        method: "PUT",
        body: JSON.stringify(v),
      });
      saved(v);
    } catch (e) {
      E((e as Error).message);
      B(false);
    }
  }
  if (custom)
    return (
      <CardEditor
        definitions
        initial={cards}
        close={() => C(false)}
        saved={(v) => {
          onCards(v);
          H((prev) => [
            ...prev,
            ...v
              .filter((c) => !cards.some((old) => old.id === c.id))
              .map((c) => "c:" + c.id),
          ]);
          C(false);
        }}
      />
    );
  return (
    <section className="widget-settings">
      <h2>{g.name} · 위젯 편집</h2>
      <p>체크한 위젯만 홈에 보여요. 화살표로 순서를 바꾸세요.</p>
      <div className="edit-tools">
        <Link to="/library">모듈 장착</Link><Link to={'/edit/'+gid}>섬바디 편집</Link>
        <EraseButton kind="group" gid={gid}/>
        <button onClick={() => A(true)}>캐릭터 꾸미기</button>
        <button onClick={() => C(true)}>맞춤 카드 관리</button>
      </div>
      {order.map((k, i) => {
        const w = dict.get(k)!;
        return (
          <div className="widget-setting" key={k}>
            <label>
              <input
                type="checkbox"
                checked={!hidden.includes(k)}
                onChange={() =>
                  H((h) =>
                    h.includes(k) ? h.filter((x) => x !== k) : [...h, k],
                  )
                }
              />
              {w.name}
              {k.startsWith("c:") && <small>맞춤 카드</small>}
            </label>
            <button
              aria-label={w.name + " 위로"}
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp size={16} />
            </button>
            <button
              aria-label={w.name + " 아래로"}
              disabled={i === order.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown size={16} />
            </button>
          </div>
        );
      })}
      <div className="edit-tools">
        <button disabled={busy} className="primary-widget" onClick={save}>
          {busy ? "저장 중…" : "배치 저장"}
        </button>
        <button onClick={close} disabled={busy}>
          취소
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {closet && <Closet g={g} close={() => A(false)} />}
    </section>
  );
}
export function CustomDetail() {
  const { gid = "", cid } = useParams(),
    { groups } = useSpace(),
    j = useJournal(),
    config = useConfig(),
    c = config.cards.find((c) => c.id === cid && (!c.gid || c.gid === gid)),
    items = c
      ? selectRows({ ...c, gid }, j.rows, j.activities, groups, new Date())
      : [];
  return (
    <>
      <Link className="back" to={back(gid)}>
        <ArrowLeft size={16} />
        대시보드로 돌아가기
      </Link>
      <div className="pagehead">
        <h1>{c?.name || "맞춤 위젯"}</h1>
      </div>
      <section className="journalpanel">
        {config.error || j.error ? (
          <p role="alert">{config.error || j.error}</p>
        ) : !config.meta || j.loading ? (
          <p>기록을 불러오는 중…</p>
        ) : !c ? (
          <p>카드를 찾지 못했어요.</p>
        ) : (
          <>
            <h2>해당 기록 {items.length}개</h2>
            {items.length ? (
              items.map((r) => (
                <p key={r.id}>
                  <Link
                    to={
                      groups.find((x) => x.id === gid)?.modules.includes(r.m)
                        ? `/module/${gid}/${r.m}` +
                          (r.aid ? `?activity=${r.aid}&day=${r.data.day}` : "")
                        : "/archive"
                    }
                  >
                    {r.data.day} · {r.data.title || r.data.category} ↗
                  </Link>
                </p>
              ))
            ) : (
              <p>조건에 맞는 기록이 없어요.</p>
            )}
          </>
        )}
      </section>
    </>
  );
}
