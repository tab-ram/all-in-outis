import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useLibrary, library } from "./LibraryData";
import { useSpace } from "./Shell";
import { type ExtRow, type Install, permName } from "./package-spec";
function Chart({
  rows,
  field,
  label,
}: {
  rows: ExtRow[];
  field: string;
  label: string;
}) {
  const points = rows
      .filter(
        (r) => r.data[field] !== undefined && Number.isFinite(+r.data[field]),
      )
      .slice(0, 7)
      .reverse(),
    max = Math.max(1, ...points.map((r) => Math.abs(+r.data[field])));
  return (
    <section className="journalpanel">
      <h2>{label} 추세</h2>
      {points.length ? (
        <figure>
          <figcaption>
            최근 {points.length}건 · {points[0].created.slice(0, 10)} ~{" "}
            {points.at(-1)!.created.slice(0, 10)}
          </figcaption>
          <div className="bars">
            {points.map((r) => (
              <div key={r.id}>
                <small>{Number(r.data[field]).toLocaleString("ko-KR")}</small>
                <i
                  style={{
                    height: (Math.abs(+r.data[field]) / max) * 56,
                    background: +r.data[field] < 0 ? "#88715b" : undefined,
                  }}
                />
                <span>{r.created.slice(5, 10)}</span>
              </div>
            ))}
          </div>
        </figure>
      ) : (
        <p>{label} 값을 기록하면 최근 기록의 변화가 보여요.</p>
      )}
    </section>
  );
}
export function ExternalLinks({ gid }: { gid: string }) {
  const { data } = useLibrary();
  return (
    <>
      {data?.installs
        .filter((i) => i.gid === gid)
        .map((i) => (
          <Link className="ext-link" key={i.id} to={"/installed/" + i.id}>
            <b>{i.spec.name}</b>
            <small>외부 모듈 · {i.spec.version} ›</small>
          </Link>
        ))}
    </>
  );
}
export function ExternalPage() {
  const { id } = useParams(),
    { data, error, refresh } = useLibrary();
  if (!data)
    return (
      <p>
        {error || "모듈을 불러오는 중…"}{" "}
        {error && <button onClick={refresh}>다시 시도</button>}
      </p>
    );
  const i = data.installs.find((x) => x.id === id);
  return i ? (
    <Installed
      key={i.id + ":" + i.spec.version + ":" + i.grants.join()}
      i={i}
    />
  ) : (
    <p>내 묶음에 설치한 모듈이 아니에요.</p>
  );
}
function Installed({ i }: { i: Install }) {
  const { groups } = useSpace(),
    { refresh } = useLibrary(),
    [rows, set] = useState<ExtRow[] | null>(null),
    [draft, fill] = useState<Record<string, string>>({}),
    [error, err] = useState(""),
    [busy, b] = useState(false),
    [msg, say] = useState("");
  const p = i.spec,
    read = i.grants.includes("read");
  const load = async () => {
    if (!read) return;
    try {
      set(await library("/" + i.id + "/entries"));
      err("");
    } catch (e) {
      set(null);
      err((e as Error).message);
    }
  };
  useEffect(() => {
    void load();
  }, [i.id]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    b(true);
    err("");
    try {
      await library("/" + i.id + "/entries", draft);
      fill({});
      savedNotice();say("");
      await load();
    } catch (e) {
      err((e as Error).message);
    } finally {
      b(false);
    }
  }
  const values = rows
      ?.map((r) => r.data[p.summary.field])
      .filter((v) => v !== undefined),
    sum = values?.map(Number).filter(Number.isFinite);
  return (
    <>
      <Link className="back" to={'/?space='+i.gid}>
        ← 대시보드로 돌아가기
      </Link>
      <div className="pagehead">
        <h1>{p.name}</h1>
        <p>
          {groups.find((g) => g.id === i.gid)?.name} · 버전 {p.version}
        </p>
      </div>
      <section className="journalpanel">
        <h2>기록 요약</h2>
        <p>
          {!read
            ? "읽기 권한이 꺼져 있어요."
            : !rows
              ? error
                ? "기록을 불러오지 못했어요."
                : "불러오는 중…"
              : !values?.length
                ? "아직 요약할 기록이 없어요."
                : `${p.fields.find((f) => f.key === p.summary.field)?.label} · ${p.summary.mode === "sum" ? sum?.reduce((a, b) => a + b, 0).toLocaleString("ko-KR") : values[0]}`}
        </p>
        {i.grants.includes("write") && (
          <form className="entryform" onSubmit={save}>
            <div className="fields">
              {p.fields.map((f) => (
                <label key={f.key}>
                  {f.label}
                  <input
                    type={f.type === "number" ? "number" : "text"}
                    step="any"
                    required
                    maxLength={1000}
                    value={draft[f.key] || ""}
                    onChange={(e) =>
                      fill({ ...draft, [f.key]: e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
            <button className="solid" disabled={busy}>
              기록 저장
            </button>
          </form>
        )}
        <small role="status">{msg}</small>
        {error && (
          <p role="alert">
            {error} {read && <button onClick={load}>다시 시도</button>}
          </p>
        )}
      </section>
      {read && p.chart && rows && (
        <Chart
          rows={rows}
          field={p.chart.field}
          label={p.fields.find((f) => f.key === p.chart?.field)?.label || ""}
        />
      )}
      <section className="journalpanel">
        <h2>내 기록</h2>
        {!read ? (
          <p>읽기 권한을 허용하면 기존 기록을 다시 볼 수 있어요.</p>
        ) : rows?.length ? (
          rows.map((r) => (
            <article className="record" key={r.id}>
              <small>{r.created.slice(0, 10)}</small>
              {Object.entries(r.data).map(([k, v]) => (
                <p key={k}>
                  <b>{p.fields.find((f) => f.key === k)?.label || k}</b> · {v}
                </p>
              ))}
            </article>
          ))
        ) : (
          <p>{rows ? "아직 기록이 없어요." : "기록을 확인하는 중이에요."}</p>
        )}
      </section>
      <section className="journalpanel">
        <h2>설치 권한</h2>
        {i.grants.length ? (
          i.grants.map((g) => (
            <button
              className="perm-line"
              key={g}
              disabled={busy}
              onClick={async () => {
                b(true);
                try {
                  await library("/" + i.id + "/revoke", { permission: g });
                  await refresh();
                } catch (e) {
                  err((e as Error).message);
                } finally {
                  b(false);
                }
              }}
            >
              {permName(g)} · 철회
            </button>
          ))
        ) : (
          <p>허용한 권한이 없어요.</p>
        )}
        <small>
          모듈함에서 버전을 선택해 다시 동의하거나 이전 공개 버전으로 돌아갈 수
          있어요. 기록은 유지돼요.
        </small>
      </section>
    </>
  );
}
import {savedNotice} from './SaveToast';
