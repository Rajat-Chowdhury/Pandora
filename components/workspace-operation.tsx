"use client";
import {useEffect,useRef} from "react";
import {toast} from "sonner";
import {useTabState} from "@/components/tab-sync";
import type {workspaceOperationStatus} from "@/app/app/operation-actions";

export type ClientOperation={id:string;status:"running"|"cancel_requested";charged?:boolean};
export function useWorkspaceOperation(kind:"add"|"search"|"retag", scope="") {
  const [operation,setOperation]=useTabState<ClientOperation|null>(`${kind}${scope}-operation`,null);
  const [,setStopped]=useTabState<string|null>(`${kind}${scope}-stopped`,null);
  const begin=()=>{
    let id:string|null=null;
    setOperation(current=>{
      if(current)return current;
      id=crypto.randomUUID();return {id,status:"running"};
    });
    if(id)setStopped(null);
    return id;
  };
  const finish=(id:string)=>setOperation(current=>current?.id===id?null:current);
  const stop=async()=>{
    if(!operation || operation.status==="cancel_requested")return;
    try {
      const response=await fetch("/api/workspace-operation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:operation.id,kind}),signal:AbortSignal.timeout(10000)});
      const result: {error?:string;charged?:boolean}=await response.json();
      if(!response.ok && !result.error)throw new Error("Stop unavailable");
      if(result.error)return void toast.error(result.error);
      setStopped(operation.id);
      setOperation(current=>current?.id===operation.id?{...current,status:"cancel_requested",charged:result.charged}:current);
      toast.info(result.charged?"Stopping. The completed AI answer already used one use.":"Stopping. No Pandora AI use was charged before this stop.");
    } catch {toast.error("Could not stop this operation. Try again.");}
  };
  const wasStopped=(id:string)=>{let stopped=false;setStopped(value=>{stopped=value===id;return value;});return stopped;};
  return {operation,begin,finish,stop,wasStopped};
}

/** Reconciles server acknowledgement after a tab closes or loses its action response. */
export function OperationSync() {
  const [add,setAdd]=useTabState<ClientOperation|null>("add-operation",null);
  const [search,setSearch]=useTabState<ClientOperation|null>("search-operation",null);
  const [,setRun]=useTabState<unknown>("add-run",null);
  const [,setAsking]=useTabState("search-asking",false);
  const latest=useRef({add,search});
  useEffect(()=>{latest.current={add,search};},[add,search]);
  useEffect(()=>{
    let active=true,inFlight=false;
    const refresh=async()=>{
      if(inFlight || !navigator.onLine)return;
      inFlight=true;
      try {
        const ids=[latest.current.add?.id,latest.current.search?.id].filter((id):id is string=>!!id);
        const params=new URLSearchParams(ids.map(id=>["id",id]));
        const http=await fetch(`/api/workspace-operation?${params}`,{cache:"no-store",signal:AbortSignal.timeout(10000)});
        if(!http.ok)return;
        const response:Awaited<ReturnType<typeof workspaceOperationStatus>>=await http.json();
        if(!active || !response.operations)return;
        for(const kind of ["add","search"] as const) {
          const current=latest.current[kind];
          const row=response.operations.find(row=>row.kind===kind && (!current || row.id===current.id));
          if(!row)continue;
          const set=kind==="add"?setAdd:setSearch;
          if(row.status==="running" || row.status==="cancel_requested") {
            if(current?.id!==row.id || current.status!==row.status)set({id:row.id,status:row.status,charged:row.charged});
          } else {
            set(old=>old?.id===row.id?null:old);
            if(kind==="add")setRun(null);else setAsking(false);
          }
        }
      } catch { /* Preserve the busy state when status cannot be verified. */ }
      finally {inFlight=false;}
    };
    void refresh();
    const timer=setInterval(()=>{if(document.visibilityState==="visible" && (latest.current.add || latest.current.search))void refresh();},1500);
    window.addEventListener("focus",refresh);
    return()=>{active=false;clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[setAdd,setSearch,setRun,setAsking]);
  return null;
}
