export type SetData={reps:string;kg:string};
export type EntryData={title:string;day:string;body:string;kind:string;amount:string;category:string;time:string;done:boolean;sets:SetData[]};
export type Entry={id:string;gid:string;m:number;data:EntryData;aid?:string};
export function dayOf(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
export const dayShift=(day:string,n:number)=>{const d=new Date(day+'T12:00');d.setDate(d.getDate()+n);return dayOf(d)};
export function fresh(m:number,day=dayOf()):EntryData{return {title:'',day,body:'',kind:m===1?'중량':m===6?'지출':'',amount:'',category:'',time:'',done:false,sets:[{reps:'',kg:''}]}}
function positive(s:unknown,int=false){return typeof s==='string'&&s.trim()!==''&&Number.isFinite(+s)&&+s>0&&+s<=1e12&&(!int||Number.isInteger(+s))}
export function valid(m:number,d:EntryData){if(!d||typeof d.title!=='string'||(!d.title.trim()&&m!==6)||d.title.length>120||typeof d.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.day)||dayOf(new Date(d.day+'T12:00'))!==d.day)return false;
 if(!['body','kind','amount','category','time'].every(k=>typeof d[k as keyof EntryData]==='string')||d.body.length>5000||d.category.length>80||typeof d.done!=='boolean'||!Array.isArray(d.sets)||d.sets.length>100)return false;
 if(m===1)return d.kind==='시간'?positive(d.amount,true):['중량','맨몸'].includes(d.kind)&&d.sets.length>0&&d.sets.every(s=>s&&positive(s.reps,true)&&(d.kind!=='중량'||positive(s.kg)));
 if(m===4)return positive(d.amount,true);if(m===5)return /^([01]\d|2[0-3]):[0-5]\d$/.test(d.time);if(m===6)return ['수입','지출'].includes(d.kind)&&positive(d.amount,true)&&!!d.category.trim();return [0,2,3].includes(m)}
export const fmt=(n:number)=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
export const exercise=(d:EntryData)=>d.kind==='시간'?+d.amount:d.sets.reduce((n,s)=>n+(+s.reps)*(d.kind==='중량'?+s.kg:1),0);
export const unit=(d:EntryData)=>d.kind==='중량'?'kg':d.kind==='맨몸'?'회':'분';
export function description(m:number,d:EntryData){switch(m){case 0:return d.done?'완료':'미완료';case 1:return `${d.kind} · ${fmt(exercise(d))}${unit(d)}`;case 2:return d.body.split('\n')[0]||'본문 없음';case 3:return '수행했어요';case 4:return `${fmt(+d.amount)}분${d.body?' · '+d.body:''}`;case 5:return d.time;default:return `${d.kind} ${fmt(+d.amount)}원 · ${d.category}`}}
export function summary(m:number,list:Entry[]){if(m>=7)return ['노트와 녹음 열기','시장 자료와 원문 열기','사용 내역과 연결 상태 열기','잔고 조회 연결 대기'][m-7];if(!list.length)return '아직 기록 없음';const t=dayOf(),today=list.filter(r=>r.data.day===t),latest=[...list].sort((a,b)=>b.data.day.localeCompare(a.data.day))[0].data;
 if(m===0)return today.length?`오늘 완료 ${today.filter(r=>r.data.done).length} / ${today.length}개`:'오늘 할 일 없음';
 if(m===3){const monday=dayShift(t,-((new Date(t+'T12:00').getDay()+6)%7));return `${today.length?'오늘 수행':'오늘 수행 기록 없음'} · 이번 주 ${list.filter(r=>r.data.day>=monday&&r.data.day<=t).length}회`}
 if(m===4)return `${today.length?'오늘 '+fmt(today.reduce((n,r)=>n+(+r.data.amount),0))+'분':'오늘 학습 기록 없음'} · 최근 ${latest.title}`;
 if(m===5){const now=new Date(),time=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`,next=list.map(x=>x.data).filter(d=>d.day+d.time>=t+time).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time))[0];return next?`다음 일정 · ${next.day} ${next.time} ${next.title}`:'예정된 일정 없음'}
 if(m===6)return '이번 달 · '+['수입','지출'].map(k=>{const a=list.filter(x=>x.data.kind===k&&x.data.day.slice(0,7)===t.slice(0,7));return `${k} ${a.length?fmt(a.reduce((s,r)=>s+(+r.data.amount),0))+'원':'기록 없음'}`}).join(' / ');
 return `${latest.title} · ${description(m,latest)}`}
