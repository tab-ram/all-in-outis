import {useEffect,useRef,useState} from 'react';
import {request,useSpace} from './Shell';
import {modules} from './outis';
import {useJournal} from './Journal';
import './erase.css';

function removeAudio(ids:string[]){if(!ids.length)return Promise.resolve();return new Promise<void>((resolve,reject)=>{const op=indexedDB.open('outis-clips',1);op.onupgradeneeded=()=>op.result.createObjectStore('audio');op.onerror=()=>reject(op.error);op.onsuccess=()=>{const db=op.result,tx=db.transaction('audio','readwrite');for(const id of ids)tx.objectStore('audio').delete(id);tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(tx.error)}}})}
type Target={kind:'personal'}|{kind:'group';gid:string}|{kind:'list';gid:string;m:number};
export default function EraseButton(props:Target){const [open,set]=useState(false);const label=props.kind==='personal'?'내 정보 초기화':props.kind==='group'?'섬바디 삭제':'목록 비우기';return <><button type="button" className="erase-link" onClick={()=>set(true)}>{label}</button>{open&&<Confirm target={props} label={label} close={()=>set(false)}/>}</>}
function Confirm({target:t,close,label}:{target:Target;close:()=>void;label:string}){const {groups}=useSpace(),{rows}=useJournal(),g=t.kind!=='personal'?groups.find(x=>x.id===t.gid):null;
  const [ids]=useState(()=>t.kind==='list'?rows.filter(r=>!r.aid&&r.gid===t.gid&&r.m===t.m).map(r=>r.id):[]);
  const [busy,B]=useState(false),[error,E]=useState(''),[finished,F]=useState(''),[left,L]=useState<string[]>([]);const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close()},[]);
  const title=t.kind==='personal'?'내 공간을 처음 상태로 되돌릴까요?':t.kind==='group'?`‘${g?.name}’ 섬바디를 삭제할까요?`:`‘${g?.name}’의 ${modules[t.m]} 목록을 비울까요?`;
  function finish(){if(t.kind!=='list'&&(t.kind==='personal'||sessionStorage.getItem('outis.widget.space')===t.gid))sessionStorage.removeItem('outis.widget.space');location.replace(t.kind==='list'?`/module/${t.gid}/${t.m}`:'/')}
  async function run(){if(busy)return;B(true);E('');try{if(left.length){await removeAudio(left);L([]);F('이 기기의 녹음 원본도 삭제했어요.');return}
    const result=await request('/erase/'+(t.kind==='personal'?'personal':t.kind==='group'?'group/'+t.gid:`list/${t.gid}/${t.m}`),{method:'DELETE',body:JSON.stringify({confirm:t.kind,ids:t.kind==='list'?ids:undefined})});
    F(t.kind==='personal'?'내 공간을 초기화했어요.':t.kind==='group'?'섬바디를 삭제했어요.':`일반 기록 ${result.removed}개를 삭제했어요.`);
    if(result.tracks?.length){L(result.tracks);await removeAudio(result.tracks);L([])}
  }catch(e){E(e instanceof Error?e.message:'다시 시도해 주세요.')}finally{B(false)}}
  return <dialog className="erase-dialog" ref={ref} aria-labelledby="erase-title" onCancel={e=>{e.preventDefault();if(!busy)(finished?finish:close)()}}><h2 id="erase-title">{finished||title}</h2>{!finished&&<><p>{t.kind==='personal'?`내 섬바디 ${groups.length}개와 그 안의 기록·노트·녹음, 개인 설정·AI 이용 내역·저장한 연결 키를 모두 삭제해요. 계정과 조직의 공개 모듈은 유지돼요.`:t.kind==='group'?'이 섬바디의 기록·루틴·노트·녹음·꾸미기와 위젯을 함께 삭제해요. 다른 섬바디는 그대로 남아요.':`현재 목록의 일반 기록 ${ids.length}개를 삭제해요. 루틴에 연동된 기록과 모듈 자체는 남아요.`}</p>{t.kind!=='list'&&<p>녹음 원본은 이 브라우저에 있는 파일만 지워요.</p>}<strong>삭제하면 복구할 수 없어요.</strong></>}{error&&<p role="alert">{finished?'이 기기의 녹음 원본 삭제를 마치지 못했어요.':error}</p>}<div>{finished?<>{left.length>0&&<button disabled={busy} onClick={run}>원본 삭제 다시 시도</button>}<button disabled={busy} onClick={finish}>{t.kind==='list'?'목록으로':'홈으로'}</button></>:<><button autoFocus disabled={busy} onClick={close}>취소</button><button className="erase-confirm" disabled={busy||(t.kind==='list'&&!ids.length)} onClick={run}>{busy?'삭제 중…':label}</button></>}</div></dialog>
}
