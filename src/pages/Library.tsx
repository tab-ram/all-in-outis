import { useState } from "react";
import { Link } from "react-router";
import { Package, ClipboardCheck, Download } from "lucide-react";
import { useSpace,request } from "../Shell";
import ModuleIcon from '../ModuleIcon';
import {savedNotice} from '../SaveToast';
import { library, useLibrary } from "../LibraryData";
import { example, problem, permName, type Spec, type Version } from "../package-spec";
import "./library.css";
import {EmptyState} from '../EmptyState';
const labels = { pending: "검수 대기", public: "공개", paused: "게시 중단", rejected: "반려" };
function Info({ s }: { s: Spec }) {
  return (
    <div className="pkginfo">
      <p>{s.description}</p>
      <small>
        {s.author} · {s.id} · 버전 {s.version}
      </small>
      <dl>
        <dt>입력칸</dt>
        <dd>
          {s.fields.map((f) => `${f.label} (${f.type === "text" ? "글" : "숫자"})`).join(", ")}
        </dd>
        <dt>요약</dt>
        <dd>
          {s.fields.find((f) => f.key === s.summary.field)?.label} ·{" "}
          {s.summary.mode === "sum" ? "합계" : "최근 값"}
        </dd>
        {s.chart && (
          <>
            <dt>그래프</dt>
            <dd>{s.fields.find((f) => f.key === s.chart?.field)?.label} · 최근 기록 막대그래프</dd>
          </>
        )}
        <dt>요청 권한</dt>
        <dd>{s.permissions.map(permName).join(" / ")}</dd>
      </dl>
    </div>
  );
}
function VersionCard({ v, manage = false }: { v: Version; manage?: boolean }) {
  const { refresh } = useLibrary(),
    { groups } = useSpace(),
    [gid, group] = useState(""),
    [agree, consent] = useState(false),
    [note, text] = useState(""),
    [busy, b] = useState(false),
    [msg, say] = useState("");
  const s = v.spec;
  async function act(path: string, body: object, message: string) {
    b(true);
    say("");
    try {
      await library("/" + path, { pkg: s.id, version: s.version, ...body });
      await refresh();
      say(message);
      consent(false);
      text("");
    } catch (e) {
      say((e as Error).message);
    } finally {
      b(false);
    }
  }
  return (
    <article className="pkgcard">
      <h3>
        {s.name} <small>{labels[v.status]}</small>
      </h3>
      <Info s={s} />
      {manage ? (
        <>
          <p>{v.note && "검수 메모: " + v.note}</p>
          {v.status !== "rejected" && (
            <>
              <label>
                검수 메모
                <input value={note} maxLength={400} onChange={(e) => text(e.target.value)} />
              </label>
              <div className="formactions">
                {v.status !== "public" && (
                  <button
                    className="solid"
                    disabled={busy}
                    onClick={() => act("review", { status: "public", note }, "공개했어요.")}
                  >
                    {v.status === "paused" ? "다시 공개" : "검수 승인·공개"}
                  </button>
                )}
                {v.status === "pending" && (
                  <button
                    disabled={busy || !note.trim()}
                    onClick={() => act("review", { status: "rejected", note }, "반려했어요.")}
                  >
                    반려
                  </button>
                )}
                {v.status === "public" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      act("review", { status: "paused", note }, "새 설치를 중단했어요.")
                    }
                  >
                    게시 중단
                  </button>
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          {groups.length ? (
            <>
              <label>
                설치할 SOMEBODY
                <select
                  value={gid}
                  onChange={(e) => {
                    group(e.target.value);
                    consent(false);
                  }}
                >
                  <option value="">SOMEBODY 선택</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="consent">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => consent(e.target.checked)}
                />
                이 버전의 요청 권한에 동의해요.
              </label>
              <button
                className="solid"
                disabled={!gid || !agree || busy}
                onClick={() =>
                  act("install", { gid, grants: s.permissions }, "선택한 SOMEBODY에 적용했어요.")
                }
              >
                이 버전 설치·적용
              </button>
            </>
          ) : (
            <Link to="/new">먼저 SOMEBODY 만들기</Link>
          )}
          <details>
            <summary>모듈 신고</summary>
            <label>
              신고 사유
              <input value={note} maxLength={400} onChange={(e) => text(e.target.value)} />
            </label>
            <button
              disabled={!note.trim() || busy}
              onClick={() => act("report", { message: note }, "운영자에게 신고했어요.")}
            >
              신고 보내기
            </button>
          </details>
        </>
      )}
      <p role="status">{msg}</p>
    </article>
  );
}
function Importer() {
  const { refresh } = useLibrary(),
    [spec, set] = useState<Spec | null>(null),
    [msg, say] = useState(""),
    [busy, b] = useState(false);
  return (
    <section className="journalpanel">
      <h2>모듈 파일 가져오기</h2>
      <p>입력칸과 요약 방식을 담은 JSON 파일을 선택해 주세요. 실행 코드는 설치할 수 없어요.</p>
      <a
        className="spec-example"
        download="독서_쪽수_예시.json"
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(example, null, 2))
        }
      >
        <Download size={15} /> 형식 예시 받기
      </a>
      <label>
        모듈 파일 (32KB 이하)
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={async (e) => {
            set(null);
            say("");
            const file = e.target.files?.[0];
            if (!file) return;
            if (!file.name.toLowerCase().endsWith(".json"))
              return say(
                "실행형 파일은 격리 검증 전이라 가져올 수 없어요. JSON 규격을 선택해 주세요.",
              );
            if (file.size > 32768) return say("32KB 이하 파일을 선택해 주세요.");
            try {
              const v = JSON.parse(await file.text()),
                err = problem(v);
              if (err) say(err);
              else set(v);
            } catch {
              say("JSON 파일 형식을 확인해 주세요.");
            }
          }}
        />
      </label>
      {spec && (
        <>
          <h3>{spec.name}</h3>
          <Info s={spec} />
          <button
            className="solid"
            disabled={busy}
            onClick={async () => {
              b(true);
              try {
                await library("/submit", spec);
                set(null);
                say("검수 대기에 등록했어요.");
                await refresh();
              } catch (e) {
                say((e as Error).message);
              } finally {
                b(false);
              }
            }}
          >
            검수 대기에 등록
          </button>
        </>
      )}
      <p role="status">{msg}</p>
    </section>
  );
}
export default function Library() {
  const {groups,save}=useSpace(),[target,T]=useState(()=>sessionStorage.getItem('outis.widget.space')||''),[busy,B]=useState(false),[problem,E]=useState('');
  const g=groups.find(x=>x.id===target)||groups[0];
  const descriptions=['해야 할 일과 완료 여부','운동 시간과 세트별 기록','잊고 싶지 않은 생각','반복하는 습관','과목별로 공부한 시간','날짜와 시간이 정해진 약속','들어온 돈과 쓴 돈','노트에 모으는 메모와 녹음','환율과 공시 원문','AI 서비스 이용 내역','외부 계좌 연결 상태'];
  async function toggle(m:number){if(!g||busy)return;B(true);E('');try{save(await request('/'+g.id,{method:'PUT',body:JSON.stringify({name:g.name,modules:toggleModule(g.modules,m)})}));savedNotice()}catch(e){E((e as Error).message)}finally{B(false)}}
  return <div className="library"><div className="pagehead"><h1>모듈함</h1><p>내 섬바디에서 쓸 모듈을 골라요. 해제해도 기록은 남아요.</p></div>
    {g&&<label className="shelf-target">모듈을 쓸 섬바디<select disabled={busy} value={g.id} onChange={e=>{T(e.target.value);sessionStorage.setItem('outis.widget.space',e.target.value)}}>{groups.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
    {!g&&<p>섬바디를 만들면 여기에 모듈을 장착할 수 있어요. <Link to="/new">섬바디 만들기 →</Link></p>}{problem&&<p role="alert">{problem}</p>}
    <div className="builtin-grid">{shelf.map(m=><article key={m} className="builtin-row"><ModuleIcon m={m}/><div><h2>{visibleName[m]}</h2><p>{m===1?'종목을 묶고 한 바퀴씩 기록해요':descriptions[m]}</p>{m===1&&g&&attached(g.modules,1)&&<Link to={`/module/${g.id}/1`}>운동 기록하기 →</Link>}</div>{g&&<button disabled={busy} className={attached(g.modules,m)?'attached':''} onClick={()=>toggle(m)}>{attached(g.modules,m)?'해제하기':'장착하기'}</button>}</article>)}</div>
    <details className="journalpanel"><summary>공개 모듈 둘러보기·관리</summary><Catalog/></details></div>
}
function Catalog() {
  const { data, error, refresh } = useLibrary(),
    { groups } = useSpace(),
    [tab, switchTab] = useState("public");
  const visible = data?.versions.filter((v) => v.status === "public") || [];
  const [target,selectTarget]=useState('');
  const selected=groups.find(g=>g.id===target)||groups[0];
  return (
    <div className="library">
      {!data ? (
        <p>
          {error || "모듈을 불러오는 중…"} {error && <button onClick={refresh}>다시 시도</button>}
        </p>
      ) : (
        <>
          <div className="shelf-tabs">
            {[
              ["public", "공개 모듈"],
              ["mine", "내 설치"],
              ...(data.admin ? [["review", "운영자 검수"]] : []),
            ].map(([key, title]) => (
              <button key={key} aria-pressed={tab === key} onClick={() => switchTab(key)}>
                {title}
              </button>
            ))}
          </div>
          {tab === "public" ? (
            visible.length ? (
              visible.map((v) => <VersionCard key={v.spec.id + v.spec.version} v={v} />)
            ) : (
              <>{groups.length>1 && <label>기본 모듈을 고를 SOMEBODY<select value={selected.id} onChange={e=>selectTarget(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}<EmptyState icon={Package} title="아직 공개된 모듈이 없어요" text="기본 모듈은 지금 바로 골라 쓸 수 있어요." action="워크스페이스에서 기본 모듈 고르기" to={selected?'/edit/'+selected.id:'/new'}/></>
            )
          ) : tab === "mine" ? (
            <section className="journalpanel">
              <h2>내 SOMEBODY에 설치한 모듈</h2>
              {data.installs.length ? (
                data.installs.map((i) => (
                  <Link className="ext-link" key={i.id} to={"/installed/" + i.id}>
                    <b>{i.spec.name}</b>
                    <small>
                      {groups.find((g) => g.id === i.gid)?.name} · {i.spec.version} ›
                    </small>
                  </Link>
                ))
              ) : (
                <div className="empty"><div className="empty-content"><span className="empty-icon"><Package/></span><h2>아직 설치한 모듈이 없어요</h2><p>공개된 모듈을 살펴보고 골라 보세요.</p><button className="cta" onClick={()=>switchTab('public')}>공개 모듈 보기</button></div></div>
              )}
            </section>
          ) : data.admin && (
            <>
              <Importer />
              <div className="listhead">
                <ClipboardCheck />
                <h2>검수·게시 관리</h2>
              </div>
              {data.versions.length ? (
                data.versions.map((v) => (
                  <VersionCard manage key={v.spec.id + v.spec.version} v={v} />
                ))
              ) : (
                <p>검수할 파일이 없어요.</p>
              )}
              <section className="journalpanel">
                <h2>접수된 신고</h2>
                {data.reports.length ? (
                  data.reports.map((r, j) => (
                    <p key={j}>
                      {r.pkg} · {r.version} — {r.message}
                    </p>
                  ))
                ) : (
                  <p>접수된 신고가 없어요.</p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
import {shelf,visibleName,attached,toggleModule} from '../circuit-model';
