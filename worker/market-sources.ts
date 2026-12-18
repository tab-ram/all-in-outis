type Item={label:string;title:string;url:string;date:string};
const fx='https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml',dart='https://dart.fss.or.kr/api/todayRSS.xml',fed='https://www.federalreserve.gov/feeds/press_all.xml';

// 각 출처의 연결, 헤더, 본문 읽기를 모두 같은 기한 안에 끝낸다.
async function xml(url:string){
  const ctl=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{ctl.abort();reject(Error('source timeout'))},3500)});
  async function read(){
    const r=await fetch(url,{headers:{'User-Agent':'OUTIS/1.0',Accept:'application/rss+xml,application/xml,text/xml'},signal:ctl.signal});
    if(!r.ok||!r.body)throw Error('source unavailable');
    const reader=r.body.getReader(),decoder=new TextDecoder();let text='',bytes=0;
    try{for(;;){const {done,value}=await reader.read();if(done)return text+decoder.decode();bytes+=value.byteLength;
      if(bytes>2*1024*1024){ctl.abort();throw Error('source too large')}text+=decoder.decode(value,{stream:true});}}
    finally{reader.releaseLock()}
  }
  try{return await Promise.race([read(),deadline])}finally{if(timer!==undefined)clearTimeout(timer)}
}
const field=(s:string,key:string)=>(s.match(new RegExp(`<${key}>([\\s\\S]*?)</${key}>`))?.[1]||'').replace(/^<!\[CDATA\[|\]\]>$/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
async function feed(url:string,label:string){const items:Item[]=[];for(const [item] of (await xml(url)).matchAll(/<item>[\s\S]*?<\/item>/g)){const link=field(item,'link'),title=field(item,'title'),date=Date.parse(field(item,'pubDate'));if(!title||!Number.isFinite(date)||!link.startsWith(new URL(url).origin+'/'))continue;items.push({label,title,url:link,date:new Date(date).toISOString().slice(0,10)});if(items.length===5)break}return items}
async function rates(){const s=await xml(fx),date=s.match(/time=['"]([\d-]{10})['"]/)?.[1];if(!date)return [];return Array.from(s.matchAll(/currency=['"](USD|KRW|JPY)['"] rate=['"]([\d.]+)['"]/g),m=>({date,label:'유럽중앙은행 기준환율',url:fx,title:`1유로 = ${Number(m[2]).toLocaleString('ko-KR',{maximumFractionDigits:5})} ${m[1]}`}))}
export async function snapshot(){const sources=await Promise.allSettled([rates(),feed(dart,'국내 기업 공시'),feed(fed,'미국 연준 보도자료')]);return sources.map((s,i)=>({name:['유럽중앙은행 기준환율','국내 기업 공시','미국 연준 보도자료'][i],items:s.status==='fulfilled'?s.value:[],available:s.status==='fulfilled'&&s.value.length>0}))}
