import {useState,type FormEvent} from 'react';
import {fresh,valid} from './records';
import {useJournal} from './Journal';
const fields=['할 일','운동명','메모 제목','반복할 습관','과목·주제','일정 제목','지출 분류'];
export default function QuickEntry({gid,m}:{gid:string;m:number}){
  const {write}=useJournal();const [name,set]=useState(''),[extra,val]=useState(''),[busy,wait]=useState(false),[message,say]=useState('');
  const aux=m===1||m===4?'시간 (분)':m===5?'시작 시간':m===6?'금액 (원)':'';
  async function submit(e:FormEvent){e.preventDefault();if(busy)return;const d=fresh(m);d.title=m===6?'':name.trim();if(m===1)d.kind='시간';if(m===6)d.category=name.trim();if(m===5)d.time=extra;else if(aux)d.amount=extra;
    if(!valid(m,d)){say('이름과 입력값을 다시 확인해 주세요.');return}wait(true);say('');try{await write(gid,m,d);set('');val('');say('기록을 저장했어요.')}catch(e){say((e as Error).message)}finally{wait(false)}}
  return <form className="quick" onSubmit={submit}><fieldset disabled={busy}><label>{fields[m]}<input required maxLength={m===6?80:120} value={name} onChange={e=>{set(e.target.value);say('')}}/></label>{aux&&<label>{aux}<input required type={m===5?'time':'number'} min={m===5?undefined:1} step={m===5?60:1} value={extra} onChange={e=>{val(e.target.value);say('')}}/></label>}<button className="solid">{busy?'저장 중':'저장'}</button></fieldset><small role="status">{message}</small></form>
}
