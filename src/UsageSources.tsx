import {useState,useEffect} from 'react';
import {api,useAction} from './featureTools';
import {savedNotice} from './SaveToast';

type Platform='claude'|'openai';
type Snapshot={provider:Platform;note:string;checked:string};
export type UsageReport={start:string;end:string;requests:number;tokens:number;usd:number|null};
export function Figures({value}:{value:UsageReport}){return <article aria-live="polite"><small>{value.start} ~ {value.end} · UTC</small><b>요청 {value.requests.toLocaleString()}회 · {value.tokens.toLocaleString()}토큰</b><p>조직 전체 비용 {value.usd===null?'조회 불가':value.usd.toLocaleString('ko-KR',{style:'currency',currency:'USD',maximumFractionDigits:6})}</p></article>}

function Provider({p,base,personal}:{p:Platform;base:string;personal:boolean}){
  const a=useAction(),q=useAction(),[snap,setSnap]=useState<Snapshot>(),[result,setResult]=useState<UsageReport>();
  const claude=p==='claude',name=claude?'Claude':'ChatGPT';
  useEffect(()=>{void a.run(async()=>{const all:Snapshot[]=await api(base+'/personal');setSnap(all.find(x=>x.provider===p))})},[base,p]);
  return personal?<section><h2>개인 채팅 한도</h2><p>{claude?'Claude 설정의 사용량에서 세션·주간 한도를 확인하세요.':'ChatGPT에서 선택한 모델의 한도 안내와 표시되는 초기화 시각을 확인하세요.'} OUTIS로 자동 동기화되지는 않아요.</p>
    <a target="_blank" rel="noreferrer" href={claude?'https://claude.ai/settings/usage':'https://chatgpt.com/'}>{name}에서 확인 ↗</a>
    {snap&&<article><small>직접 기록 · {new Date(snap.checked).toLocaleString('ko-KR')}</small><b>{snap.note}</b></article>}
    <form onSubmit={e=>{e.preventDefault();const f=e.currentTarget,note=new FormData(f).get('note');void a.run(async()=>{setSnap(await api(base+'/personal',{provider:p,note}));savedNotice();f.reset()})}}><label>확인한 한도 또는 초기화 시각<input name="note" maxLength={160} required placeholder="공식 화면에 표시된 내용을 적어 주세요"/></label><button disabled={a.busy}>한도 기록 저장</button></form>{a.error&&<p role="alert">{a.error}</p>}</section>:
    <section><h2>{claude?'Claude':'OpenAI'} API 사용량</h2><p>오늘을 제외한 최근 7일(UTC) · {claude?'Claude Console 조직의 요청·토큰과 비용':'조직의 텍스트 생성 요청·토큰과 전체 API 비용'}을 조회해요. 채팅 구독료는 포함하지 않아요.</p>
    <a href={claude?'https://platform.claude.com/settings/admin-keys':'https://platform.openai.com/settings/organization/admin-keys'} target="_blank" rel="noreferrer">조직 관리자 키 관리 ↗</a>
    <form onSubmit={e=>{e.preventDefault();const f=e.currentTarget,key=String(new FormData(f).get('key')||'').trim();setResult(undefined);void q.run(async()=>{setResult(await api(base+'/'+p+'/lookup',{key}));f.reset()})}}><label>조직 관리자 키<input type="password" name="key" autoComplete="off" required maxLength={512} spellCheck={false}/></label><small>이번 조회에만 사용하고 저장하지 않아요.</small><button disabled={q.busy}>{q.busy?'조회하는 중…':'최근 7일 조회'}</button></form>{q.error&&<p role="alert">{q.error}</p>}{result&&<Figures value={result}/>}</section>
}
export default function UsageSources({base,personal}:{base:string;personal:boolean}){const [p,set]=useState<Platform>('claude');return <><div className="flexline usage-choice" role="group" aria-label="사용량 서비스">{(['claude','openai'] as const).map(n=><button key={n} aria-pressed={p===n} onClick={()=>set(n)}>{n==='claude'?'Claude':'ChatGPT · OpenAI'}</button>)}</div><Provider key={base+p} p={p} base={base} personal={personal}/></>}
