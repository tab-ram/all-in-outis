import {useEffect,useState} from 'react';
export function savedNotice(){window.dispatchEvent(new Event('outis:saved'))}
export default function SaveToast(){const [shown,S]=useState(0);useEffect(()=>{let timer:ReturnType<typeof setTimeout>;function show(){clearTimeout(timer);S(n=>n+1);timer=setTimeout(()=>S(0),2700)}window.addEventListener('outis:saved',show);return()=>{clearTimeout(timer);window.removeEventListener('outis:saved',show)}},[]);return <div role="status" aria-live="polite" aria-atomic="true">{shown>0&&<div key={shown} className="saved-toast">✓ 저장되었습니다!</div>}</div>}
