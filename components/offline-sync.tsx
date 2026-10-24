"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {toast} from "sonner";
import {replayEdit} from "@/app/app/edit-actions";
import * as online from "@/app/app/actions";
import {readEdits,storeEdits,removeEdit,type ResourceEdit} from "@/lib/offline-edits";
import {refreshWorkspace} from "@/lib/tab-sync";
import {Button} from "@/components/ui/button";

type Input=Pick<ResourceEdit,"item"|"field"|"value">;
const Context=createContext<{edits:ResourceEdit[];enqueue:(edits:Input[])=>Promise<{ok:true;queued:true}|{error:string}>}|null>(null);
export function OfflineSync({account:givenAccount,snapshot,children}:{account?:string;snapshot?:object;children:ReactNode}) {
  const account=givenAccount && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(givenAccount)?givenAccount:undefined;
  const router=useRouter();
  const [edits,setEdits]=useState<ResourceEdit[]>([]),[connected,setConnected]=useState(true),[syncing,setSyncing]=useState(false),[error,setError]=useState("");
  const [confirmed,setConfirmed]=useState<ResourceEdit[]>([]);
  const visibleEdits=useMemo(()=>[...confirmed,...edits],[confirmed,edits]);
  const updateEdits=useCallback((next:ResourceEdit[])=>setEdits(previous=>previous.length===next.length && previous.every((edit,i)=>edit.id===next[i].id)?previous:next),[]);
  useEffect(()=>{let active=true;void Promise.resolve(snapshot).then(()=>{if(active)setConfirmed([]);});return()=>{active=false;};},[snapshot]);
  const reload=useCallback(async()=>{if(account)updateEdits(await readEdits(account));},[account,updateEdits]);
  const notify=useCallback(()=>{window.dispatchEvent(new Event("pandora:edits"));if(typeof BroadcastChannel!=="undefined"){const channel=new BroadcastChannel("pandora:edits");channel.postMessage(account);channel.close();}},[account]);
  useEffect(()=>{
    if(!account)return;
    let active=true,running=false,version:string|undefined;
    const channel=typeof BroadcastChannel!=="undefined"?new BroadcastChannel("pandora:edits"):null;
    const sync=async()=>{
      if(running || !active)return;
      setConnected(navigator.onLine);
      if(!navigator.onLine){await reload().catch(()=>{});return;}
      running=true;
      try {
        const pending=await readEdits(account);
        if(active)updateEdits(pending);
        const response=await fetch("/api/workspace-sync",{cache:"no-store",signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw new Error("Sync unavailable");
        const next=await response.json() as {version:string};
        if(version!==undefined && version!==next.version)router.refresh();
        version=next.version;
        if(active){setConnected(true);setError("");}
        if(!pending.length)return;
        if(active){setSyncing(true);setError("");}
        let changed=false;
        for(const edit of pending) {
          if(!active || !navigator.onLine)break;
          const result=await replayEdit(edit);
          if("error" in result){if(active)setError(result.error);break;}
          if(active && result.state==="applied")setConfirmed(previous=>[...previous,edit]);
          await removeEdit(edit.id);changed=true;
        }
        // Fetch before dropping overlays to avoid flashing the old server snapshot.
        if(changed){refreshWorkspace(router);notify();}
        if(active)await reload();
      } catch {if(active){setConnected(false);setError("Couldn't reach Pandora. Your edits are kept on this device.");}}
      finally{running=false;if(active)setSyncing(false);}
    };
    const wake=()=>void sync();
    if(channel)channel.onmessage=event=>{if(event.data===account)wake();};
    window.addEventListener("online",wake);window.addEventListener("offline",wake);window.addEventListener("focus",wake);window.addEventListener("pandora:edits",wake);
    const timer=setInterval(()=>{if(document.visibilityState==="visible")wake();},15000);
    void readEdits(account).then(pending=>{if(active)updateEdits(pending);return sync();}).catch(()=>setError("Offline storage is unavailable. Keep drafts open until saved."));
    return()=>{active=false;clearInterval(timer);channel?.close();window.removeEventListener("online",wake);window.removeEventListener("offline",wake);window.removeEventListener("focus",wake);window.removeEventListener("pandora:edits",wake);};
  },[account,notify,reload,router,updateEdits]);
  const enqueue=useCallback(async(input:Input[]):Promise<{ok:true;queued:true}|{error:string}>=>{
    if(!account)return {error:"Sign in to save edits."};
    try {
      await storeEdits(input.map(edit=>({...edit,id:crypto.randomUUID(),at:new Date().toISOString(),account})));
      await reload();notify();
      if(!navigator.onLine)toast("Edit kept on this device. It will sync when you reconnect.");
      return {ok:true,queued:true};
    } catch(error){return {error:error instanceof Error?error.message:"Couldn't keep this edit. Leave your draft open."};}
  },[account,notify,reload]);
  return <Context.Provider value={account?{edits:visibleEdits,enqueue}:null}>{children}{account && (!connected || syncing || edits.length>0 || error) && <div role="status" aria-live="polite" className="workspace-notice fixed left-1/2 top-20 z-50 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-xl border px-3 py-2 text-xs">
    <span>{!connected?"Offline. Edits stay on this device.":syncing?"Reconnecting · syncing edits…":error||`${edits.length} edit${edits.length===1?"":"s"} waiting to sync`}</span>
    {error && connected && <Button variant="ghost" size="sm" onClick={notify}>Retry</Button>}
  </div>}</Context.Provider>;
}
export function usePendingEdits(){return useContext(Context)?.edits??[];}
export function useResourceActions() {
  const context=useContext(Context);
  return {
    updateItem:(id:string,fields:{title?:string;note?:string})=>context?context.enqueue(Object.entries(fields).map(([field,value])=>({item:id,field:field as "title"|"note",value}))):online.updateItem(id,fields),
    setFavorite:(id:string,favorite:boolean)=>context?context.enqueue([{item:id,field:"favorite",value:favorite}]):online.setFavorite(id,favorite),
    setItemTags:(id:string,tags:string[])=>context?context.enqueue([{item:id,field:"tags",value:tags}]):online.setItemTags(id,tags),
    linkItems:(a:string,b:string)=>context?context.enqueue([{item:a,field:"connection",value:{other:b,linked:true}}]):online.linkItems(a,b),
    unlinkItems:(a:string,b:string)=>context?context.enqueue([{item:a,field:"connection",value:{other:b,linked:false}}]):online.unlinkItems(a,b),
    deleteItems:async(ids:string[])=>{if(!context)return online.deleteItems(ids);const result=await context.enqueue(ids.map(item=>({item,field:"delete",value:true})));return "error" in result?result:{deleted:ids.length};},
  };
}
