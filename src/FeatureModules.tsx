import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ChevronRight } from "lucide-react";
import ModuleIcon from "./ModuleIcon";
import {
  InlineModule as BasicInline,
  ModuleDetail as BasicDetail,
} from "./ModuleView";
import { modules, type Somebody } from "./outis";
import { useSpace } from "./Shell";
import { api, useAction } from "./featureTools";
import ClipNotes from "./ClipNotes";
import Projects from './Projects';
import CircuitPage from './Training';import {attached} from './circuit-model';
import "./features.css";
export function InlineModule({ g, m }: { g: Somebody; m: number }) {
  if (m < 7) return <BasicInline g={g} m={m} />;
  return (
    <section className="install">
      <Link className="module" to={`/module/${g.id}/${m}`}>
        <ModuleIcon m={m} />
        <b>{modules[m]}</b>
        <ChevronRight size={16} />
      </Link>
      <p className="synopsis">
        {
          [
            "메모와 녹음을 노트로 모아요.",
            "환율·공시·경제 소식의 원문을 확인해요.",
            "내 호출 내역과 공급자 사용량을 확인해요.",
            "잔고 조회 연결 상태를 확인해요.",
          ][m - 7]
        }
      </p>
    </section>
  );
}
type Fact = {
  title: string;
  url: string;
  date: string;
  label: string;
  note?: string;
};
type Source = { name: string; items: Fact[]; available: boolean };
function Citation({ f }: { f: Fact }) {
  return (
    <article>
      <small>
        {f.date} · {f.label}
      </small>
      {f.note && <p>{f.note}</p>}
      <a href={f.url} target="_blank" rel="noreferrer">
        {f.title} ↗
      </a>
    </article>
  );
}
function Market({ gid }: { gid: string }) {
  const a = useAction(),
    [feed, set] = useState<Source[]>([]),
    [brief, B] = useState<Fact[]>([]);
  const base = gid + "/market";
  async function load() {
    B([]);
    set(await api(base + "/feed"));
  }
  useEffect(() => {
    void a.run(load);
  }, [base]);
  return (
    <section className="journalpanel phase">
      <h2>시장 브리핑</h2>
      <p>
        기준환율과 공식 발표를 원문 기준일과 함께 읽어요. 국내 종목 시세는 아직
        연결되지 않았어요.
      </p>
      <div className="flexline">
        <button disabled={a.busy} onClick={() => a.run(load)}>
          자료 새로고침
        </button>
        <button
          disabled={a.busy || !feed.some((s) => s.available)}
          onClick={() =>
            a.run(async () => {
              B([]);
              B(await api(base + "/brief", {}));
            })
          }
        >
          근거로 브리핑 만들기
        </button>
      </div>
      {a.busy && <p role="status">자료를 확인하는 중…</p>}
      {a.error && <p role="alert">{a.error}</p>}
      {brief.length > 0 && (
        <section>
          <h2>AI가 고른 주요 내용</h2>
          {brief.map((f, i) => (
            <Citation key={i} f={f} />
          ))}
        </section>
      )}
      {feed.map((s, i) => (
        <section key={s.name}>
          <h2>{s.name}</h2>
          {!s.available && (
            <p>
              현재 자료를 불러오지 못했어요.{" "}
              <a
                href={
                  [
                    "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
                    "https://dart.fss.or.kr/",
                    "https://www.federalreserve.gov/newsevents/pressreleases.htm",
                  ][i]
                }
                target="_blank"
                rel="noreferrer"
              >
                공식 사이트 열기 ↗
              </a>
            </p>
          )}
          {s.items.map((f) => (
            <Citation key={f.title + f.url} f={f} />
          ))}
        </section>
      ))}
    </section>
  );
}
type UsageInfo = {
  tail: string | null;
  rows: { kind: string; n: number; tokens: number | null }[];
};
type Report = {
  start: string;
  end: string;
  requests: number;
  tokens: number;
  usd: number | null;
};
function Usage({ gid }: { gid: string }) {
  const [mode,choose]=useState('개인 한도');
  const a = useAction(),
    [info, I] = useState<UsageInfo>(),
    [result, R] = useState<Report>(),
    base = gid + "/usage";
  async function load() {
    I(await api(base + "/info"));
  }
  useEffect(() => {
    void a.run(load);
  }, [base]);
  return (
    <section className="journalpanel phase">
      <label>확인할 내역<select value={mode} onChange={e=>choose(e.target.value)}>{['개인 한도','조직 사용량','Enterprise 연결'].map(v=><option key={v}>{v}</option>)}</select></label>
      {mode!=='Enterprise 연결'&&<UsageSources base={base} personal={mode==='개인 한도'}/>}
      <section>
        <h2>OUTIS 안에서 쓴 AI</h2>
        <p>최근 7일 · 내가 요청한 전사와 요약, 브리핑을 집계해요.</p>
        {info &&
          (info.rows.length ? (
            info.rows.map((r) => (
              <article key={r.kind}>
                <b>{r.kind}</b>
                <p>
                  {r.n}회 ·{" "}
                  {r.tokens === null
                    ? "토큰 미제공"
                    : r.tokens.toLocaleString() + "토큰"}
                </p>
              </article>
            ))
          ) : (
            <p>호출 0회</p>
          ))}
      </section>
      {mode==='Enterprise 연결'&&<section>
        <h2>Claude Enterprise 조직 연결</h2>
        {info &&
          (info.tail ? (
            <>
              <p>연결된 조회 키 ····{info.tail}</p>
              <div className="flexline">
                <button
                  disabled={a.busy}
                  onClick={() =>
                    a.run(async () => {
                      R(undefined);
                      R(await api(base + "/report"));
                    })
                  }
                >
                  사용량 조회
                </button>
                <button
                  disabled={a.busy}
                  onClick={() =>
                    a.run(async () => {
                      await api(base + "/connect", undefined, "DELETE");
                      R(undefined);
                      await load();
                    })
                  }
                >
                  연결 해제
                </button>
              </div>
              {result && <Figures value={result} />}
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget,
                  data = new FormData(f);
                void a.run(async () => {
                  await api(base + "/connect", {
                    key: data.get("credential"),
                    readOnly: data.has("ro"),
                  });
                  f.reset();
                  await load();
                });
              }}
            >
              <label>
                <input type="checkbox" name="ro" required />내 조직에서
                read:analytics 권한만 부여했어요.
              </label>
              <label>
                보관할 조회 전용 키
                <input
                  name="credential"
                  type="password"
                  autoComplete="off"
                  required
                  maxLength={250}
                />
              </label>
              <button disabled={a.busy}>검증 후 연결</button>
            </form>
          ))}
      </section>}
      {a.error && <p role="alert">{a.error}</p>}
    </section>
  );
}
export function ModuleDetail() {
  const { id, m: raw } = useParams(),
    m = Number(raw),
    { groups } = useSpace(),
    g = groups.find((x) => x.id === id);
  if ((m===1||m===3)&&g&&attached(g.modules,1))return <CircuitPage key={g.id} gid={g.id}/>;
  if(m===0&&g?.modules.includes(0))return <Projects key={g.id} gid={g.id}/>;
  if (m < 7 || !g?.modules.includes(m)) return <BasicDetail />;
  return (
    <>
      <Link className="back" to={'/?space='+g.id}>
        <ArrowLeft size={16} />
        대시보드로 돌아가기
      </Link>
      <div className="pagehead">
        <h1>{modules[m]}</h1>
      </div>
      {m === 7 ? (
        <ClipNotes key={g.id} gid={g.id} />
      ) : m === 8 ? (
        <Market key={g.id} gid={g.id} />
      ) : m === 9 ? (
        <Usage key={g.id} gid={g.id} />
      ) : (
        <section className="journalpanel phase">
          <h2>잔고 조회 연결 대기</h2>
          <p>
            업비트 개인 키의 외부 보관 허용 여부와 접속 가능한 고정 주소를
            확인해야 해요. 지금은 키를 입력받지 않아요.
          </p>
          <article>
            <b>내 포켓 잔고</b>
            <p>조회 불가 · 기준 시각 없음</p>
            <a
              href="https://docs.upbit.com/kr/reference/get-balance"
              target="_blank"
              rel="noreferrer"
            >
              업비트 잔고 조회 조건 ↗
            </a>
          </article>
        </section>
      )}
    </>
  );
}
import UsageSources, { Figures } from "./UsageSources";
