import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useOutletContext } from "react-router";
import {
  Orbit,
  PanelsTopLeft,
  Archive,
  Compass,
  ChevronRight,
  LockKeyhole,
  Layers3,
  Blocks,
} from "lucide-react";
import type { Somebody } from "./outis";
import "./outis.css";
const pendingReads = new Map<string, ReturnType<Response['json']>>();
export async function request(url: string, options: RequestInit = {}, base = "/api/somebodies") {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type','application/json');
  if (import.meta.env.DEV) {
    let id = localStorage.getItem("outis.preview.v1");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("outis.preview.v1", id);
    }
    headers.set('x-outis-preview',id);
  }
  const read=(options.method||'GET').toUpperCase()==='GET', path=base+url;
  const share=read&&!options.signal, key=JSON.stringify([path,Array.from(headers.entries())]);
  async function perform(){
    for(let attempt=0;;attempt++){
      let r:Response|undefined;
      try{r=await fetch(path,{...options,headers});if(r.ok){if(!read)pendingReads.clear();return await r.json()}}
      catch(e){if(options.signal?.aborted||!(e instanceof TypeError))throw e;r=undefined;}
      if(read&&attempt<4&&(!r||[502,503,504].includes(r.status))){
        await r?.body?.cancel().catch(()=>{});
        await new Promise(resolve=>setTimeout(resolve,[250,600,1200,2000][attempt]));continue;
      }
      const body=r?await r.json().catch(()=>null):null;
      throw Error(body?.error||(read?'연결이 끊겼어요. 잠시 뒤 다시 시도해 주세요.':'응답을 받지 못했어요. 다시 저장하기 전에 기록을 확인해 주세요.'));
    }
  }
  if(!share)return perform();
  const current=pendingReads.get(key);if(current)return current;
  const pending=perform().finally(()=>{if(pendingReads.get(key)===pending)pendingReads.delete(key)});pendingReads.set(key,pending);return pending;
}
type Space = { groups: Somebody[]; save: (g: Somebody) => void };
export const useSpace = () => useOutletContext<Space>();
const nav = [
  { to: "/", label: "워크스페이스", en: "Workspace", Icon: PanelsTopLeft },
  { to: "/terra", label: "행성", en: "Terra", Icon: Orbit },
  { to: "/archive", label: "아카이브", en: "Archive", Icon: Archive },
  { to: "/library", label: "모듈함", en: "Modules", Icon: Blocks },
];
export default function Shell() {
  const [groups, set] = useState<Somebody[] | null>(null),
    [error, err] = useState(""),
    [retry, again] = useState(0);
  const path = useLocation().pathname;
  useEffect(()=>{if(!window.location.hash)window.scrollTo(0,0)},[path]);
  const current = nav.find((n) => n.to === path) || nav[0];
  useEffect(() => {
    let ok = true;
    err("");
    request("")
      .then((a) => {
        if (ok) set(a);
      })
      .catch((e) => {
        if (ok) err(e.message);
      });
    return () => {
      ok = false;
    };
  }, [retry]);
  return (
    <div className="outis">
      <a className="skip" href="#content">
        본문으로
      </a>
      <header className="bar">
        <div className="bar-in">
          <NavLink className="wordmark" to="/" aria-label="OUTIS 첫 화면">
            <Orbit size={33} strokeWidth={2.3} />
            OUTIS
          </NavLink>
          <nav aria-label="주 메뉴">
            {nav.map(({ Icon, to, label }) => (
              <NavLink
                key={to}
                end
                className={({ isActive }) =>
                  (to === "/" ? current.to === "/" : isActive) ? "on" : ""
                }
                to={to}
              >
                <Icon size={17} />
                {label}
              </NavLink>
            ))}
          </nav>
          <span className="private">
            <LockKeyhole size={14} /> 개인 공간
          </span>
        </div>
      </header>
      <main id="content" className="canvas">
        {!nav.some(n=>n.to===path) && !/^\/(module|widget|installed)\//.test(path) && <div className="crumb">
          <Compass size={14} /> 개인 공간 <ChevronRight size={12} />{" "}
          <strong>{current.label}</strong>
        </div>}
        {error ? (
          <div role="alert">
            {error} <button onClick={() => again((x) => x + 1)}>다시 시도</button>
          </div>
        ) : groups === null ? (
          <p role="status">공간을 불러오는 중…</p>
        ) : (
          <Outlet
            context={{
              groups,
              save: (g: Somebody) =>
                set((old) =>
                  old?.some((x) => x.id === g.id)
                    ? old.map((x) => (x.id === g.id ? {...x,...g} : x))
                    : [...(old || []), g],
                ),
            }}
          />
        )}
      </main>
      <SaveToast/>
      <footer className="foot">
        <span>
          <Layers3 size={14} /> OUTIS
        </span>
        나의 작은 기록 공간
      </footer>
    </div>
  );
}
import SaveToast from './SaveToast';
