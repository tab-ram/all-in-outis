import { useState, type FormEvent } from "react";
import { fresh, valid, type Entry, type EntryData } from "./records";
import { useJournal } from "./Journal";
import {savedNotice} from './SaveToast';
const titles = [
  "할 일",
  "운동명",
  "메모 제목",
  "반복할 습관",
  "과목·주제",
  "일정 제목",
  "내역 이름 (선택)",
];
export default function EntryForm({
  gid,
  m,
  entry,
  initialDay,
  onDay,
  close,
  savePart,
}: {
  gid: string;
  m: number;
  entry?: Entry;
  initialDay?: string;
  onDay?: (day:string)=>void;
  close?: () => void;
  savePart?: (d: EntryData) => Promise<void>;
}) {
  const { write } = useJournal();
  const [d, set] = useState<EntryData>(
      () => entry?.data || {...fresh(m, initialDay),...(m===1?{kind:'시간'}:m===6?{category:'미분류'}:{})},
    ),
    [busy, b] = useState(false),
    [error, err] = useState(""),
    [expanded, expand] = useState(false);
  const change = <K extends keyof EntryData>(key: K, v: EntryData[K]) => {
    set((a) => ({ ...a, [key]: v }));
    err("");
    if(key==='day'&&onDay)onDay(String(v));
  };
  const input = (
    label: string,
    k: "title" | "day" | "amount" | "category" | "time",
    type = "text",
    required = true,
  ) => (
    <label>
      {label}
      <input
        required={required}
        type={type}
        min={type === "number" ? 1 : undefined}
        maxLength={k === "category" ? 80 : 120}
        value={k==='day'&&onDay?initialDay:d[k]}
        onChange={(e) => change(k, e.target.value)}
      />
    </label>
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const data={...d,day:onDay?(initialDay??d.day):d.day};
    if (!valid(m, data)) {
      err("항목 이름, 날짜와 수치를 확인해 주세요.");
      return;
    }
    b(true);
    err("");
    try {
      if (savePart) await savePart(data);
      else await write(gid, m, { ...data, title: d.title.trim() }, entry?.id);
      set({...fresh(m,initialDay),...(m===1?{kind:'시간'}:m===6?{category:'미분류'}:{})});expand(false);savedNotice();
      close?.();
    } catch (e) {
      err((e as Error).message);
    } finally {
      b(false);
    }
  }
  return (
    <form className="entryform" onSubmit={submit} onInvalidCapture={e=>{if((e.target as HTMLElement).closest('[hidden]'))expand(true)}}>
      <fieldset disabled={busy}>
        <div className="fields">
          {!savePart&&m!==6&&input(titles[m],'title')}
          {(m===4||(m===1&&d.kind==='시간'))&&input(m===4?'학습 시간 (분)':'운동 시간 (분)','amount','number')}
          {m===5&&input('시작 시간','time','time')}
          {m===6&&<><label>구분<select value={d.kind} onChange={e=>change('kind',e.target.value)}><option>지출</option><option>수입</option></select></label>{input('금액 (원)','amount','number')}</>}
        </div>
        <button className="options-toggle" aria-expanded={expanded} type="button" onClick={()=>expand(!expanded)}>{expanded?'− 상세 옵션 접기':'+ 상세 옵션 더보기'}</button>
        <div className="fields" hidden={!expanded}>
          {!savePart&&input('날짜','day','date')}
          {savePart && m !== 0 && (
            <label className="tick">
              <input
                type="checkbox"
                checked={d.done}
                onChange={(e) => change("done", e.target.checked)}
              />
              이 회차 완료
            </label>
          )}
          {m === 3 && !entry && (
            <RoutineNames gid={gid} choose={(name) => change("title", name)} />
          )}
          {m === 0 && (
            <label className="tick">
              <input
                type="checkbox"
                checked={d.done}
                onChange={(e) => change("done", e.target.checked)}
              />
              완료
            </label>
          )}
          {m === 1 && (
            <label>
              활동 유형
              <select
                value={d.kind}
                onChange={(e) => change("kind", e.target.value)}
              >
                {["중량", "맨몸", "시간"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          {m === 1 && d.kind !== "시간" && (
            <div className="sets">
              {d.sets.map((s, i) => (
                <div className="setline" key={i}>
                  <span>{i + 1}세트</span>
                  {(
                    ["reps", ...(d.kind === "중량" ? ["kg"] : [])] as const
                  ).map((key) => {
                    const k = key as "reps" | "kg";
                    return (
                      <label key={k}>
                        {k === "kg" ? "중량 (kg)" : "횟수"}
                        <input
                          required
                          type="number"
                          min={k === "kg" ? 0.001 : 1}
                          step={k === "kg" ? "any" : 1}
                          value={s[k]}
                          onChange={(e) =>
                            change(
                              "sets",
                              d.sets.map((v, j) =>
                                j === i ? { ...v, [k]: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </label>
                    );
                  })}
                  <button
                    type="button"
                    aria-label={`${i + 1}세트 삭제`}
                    disabled={d.sets.length === 1}
                    onClick={() =>
                      change(
                        "sets",
                        d.sets.filter((_, j) => i !== j),
                      )
                    }
                  >
                    빼기
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={d.sets.length >= 100}
                onClick={() =>
                  change("sets", [...d.sets, { reps: "", kg: "" }])
                }
              >
                + 세트 추가
              </button>
            </div>
          )}
          {(m === 2 || m === 4) && (
            <label className="wide">
              {m === 2 ? "메모 본문" : "학습 내용"}
              <textarea
                rows={2}
                maxLength={5000}
                value={d.body}
                onChange={(e) => change("body", e.target.value)}
              />
            </label>
          )}
          {m===6&&<>{!savePart&&input(titles[m],'title','text',false)}{input('분류','category')}</>}
        </div>
        <div className="formactions">
          <button className="solid" disabled={busy}>
            {busy ? "저장하는 중…" : entry ? "변경 저장" : "기록 저장"}
          </button>
          {close && (
            <button type="button" onClick={close}>
              취소
            </button>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </fieldset>
    </form>
  );
}
function RoutineNames({
  gid,
  choose,
}: {
  gid: string;
  choose: (name: string) => void;
}) {
  const names = [
    ...new Set(
      useJournal()
        .rows.filter((r) => r.gid === gid && r.m === 3)
        .map((r) => r.data.title),
    ),
  ];
  return names.length ? (
    <label>
      기존 습관 불러오기
      <select value="" onChange={(e) => choose(e.target.value)}>
        <option value="">습관 선택</option>
        {names.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  ) : null;
}
