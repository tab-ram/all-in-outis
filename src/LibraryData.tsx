import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';import {request} from './Shell';import type {Install,Version} from './package-spec';
type Catalog={admin:boolean;installs:Install[];versions:Version[];reports:{pkg:string;version:string;message:string}[]};
export const library=(path:string,body?:unknown)=>request(path,body===undefined?{}:{method:'POST',body:JSON.stringify(body)},'/api/library');
const C=createContext<{data:Catalog|null;error:string;refresh:()=>Promise<void>}>({data:null,error:'',refresh:async()=>{}});export const useLibrary=()=>useContext(C);
export function LibraryProvider({children}:{children:ReactNode}){const [data,set]=useState<Catalog|null>(null),[error,err]=useState('');async function refresh(){try{set(await library(''));err('')}catch(e){set(null);err((e as Error).message)}}useEffect(()=>{void refresh()},[]);return <C.Provider value={{data,error,refresh}}>{children}</C.Provider>}
