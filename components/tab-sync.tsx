"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type SetStateAction, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { TabStore } from "@/lib/tab-sync";


const Context=createContext<TabStore|null>(null);
export function TabSync({account,children}:{account?:string;children:ReactNode}) {
  const router=useRouter();
  const store=useMemo(()=>new TabStore(account??"local"),[account]);
  useEffect(()=>{
    if(!account || typeof BroadcastChannel==="undefined")return;
    store.identify(crypto.randomUUID());
    const channel=new BroadcastChannel(`pandora:workspace:v1:${account}`);
    store.connect(message=>channel.postMessage(message));
    channel.onmessage=event=>{if(event.data?.type==="refresh")router.refresh();else store.receive(event.data);};
    const changed=()=>channel.postMessage({type:"refresh"});
    const focus=()=>{router.refresh();channel.postMessage({type:"hello"});};
    window.addEventListener("pandora:workspace-changed",changed);
    window.addEventListener("focus",focus);
    channel.postMessage({type:"hello"});
    return()=>{store.disconnect();channel.close();window.removeEventListener("pandora:workspace-changed",changed);window.removeEventListener("focus",focus);};
  },[account,router,store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useTabState<T>(key:string,initial:T) {
  const context=useContext(Context);
  const local=useMemo(()=>new TabStore("local"),[]);
  const store=context??local;
  const initialRef=useRef(initial);
  const value=useSyncExternalStore(store.subscribe,()=>store.read(key,initialRef.current),()=>initialRef.current);
  const set=useCallback((next:SetStateAction<T>)=>{
    const old=store.read(key,initialRef.current);
    store.write(key,typeof next==="function"?(next as (value:T)=>T)(old):next);
  },[key,store]);
  return [value,set] as const;
}
