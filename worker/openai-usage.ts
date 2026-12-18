import {FeatureError} from './gateway';

export async function openAIUsage(key:string){
  const end=Math.floor(Date.now()/86400000)*86400,start=end-7*86400;
  const query=new URLSearchParams({start_time:String(start),end_time:String(end),bucket_width:'1d',limit:'7'});
  async function rows(path:string){
    const response=await fetch('https://api.openai.com/v1/organization/'+path+'?'+query,{headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw new FeatureError(response.status===429?'조회가 많아요. 잠시 뒤 다시 시도해 주세요.':[401,403].includes(response.status)?'조직 사용량을 읽을 수 없어요. 관리자 키와 권한을 확인해 주세요.':'OpenAI에서 사용량을 불러오지 못했어요.',502);
    const body=await response.json() as {data?:{results?:Record<string,unknown>[]}[];has_more?:boolean};
    if(!Array.isArray(body.data)||body.has_more||body.data.some(b=>!Array.isArray(b.results)))throw new FeatureError('전체 기간의 사용량을 확인할 수 없어요.',502);
    return body.data.flatMap(b=>b.results!);
  }
  const number=(v:unknown)=>{if(typeof v!=='number'||!Number.isFinite(v))throw new FeatureError('집계값을 확인할 수 없어요.',502);return v};
  const [usage,usd]=await Promise.all([rows('usage/completions'),rows('costs').then(list=>list.reduce((total,row)=>{const amount=row.amount as {value?:number;currency?:string};if(amount?.currency?.toLowerCase()!=='usd')throw new Error();return total+number(amount.value)},0)).catch(()=>null)]);
  const day=(t:number)=>new Date(t*1000).toISOString().slice(0,10);
  return {start:day(start),end:day(end-1),requests:usage.reduce((s,r)=>s+number(r.num_model_requests),0),tokens:usage.reduce((s,r)=>s+number(r.input_tokens)+number(r.output_tokens),0),usd};
}
