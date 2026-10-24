import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type OperationKind="add"|"search"|"retag";
type Operation={kind:OperationKind;id:string;user:string;admin:SupabaseClient<Database>;signal:AbortSignal};
const context=new AsyncLocalStorage<Operation>();
export const currentOperation=()=>context.getStore();
export const validOperationId=(id:unknown):id is string=>typeof id==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export class OperationStopped extends Error {}
export function checkOperation(){if(context.getStore()?.signal.aborted)throw new OperationStopped("Stopped");}
export function operationSignal(timeout:number){
  const signal=context.getStore()?.signal;
  return signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout);
}

export async function withWorkspaceOperation<T extends object>(supabase:SupabaseClient<Database>,kind:OperationKind,id:string|undefined,work:()=>Promise<T>):Promise<T|{error:string;cancelled?:true}> {
  const parent=currentOperation();
  if(parent){checkOperation();return work();}
  if(id!==undefined && !validOperationId(id))return {error:"Invalid operation. Try again."};
  const token=id??randomUUID();
  const controller=new AbortController();
  let timer:ReturnType<typeof setInterval>|undefined;
  let admin:SupabaseClient<Database>|undefined;
  let user:string|undefined;
  let started=false,failed=false;
  try {
    const auth=await supabase.auth.getClaims();user=auth.data?.claims.sub;
    const key=process.env.SUPABASE_SECRET_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
    if(auth.error || !user || !key || !url)return {error:"Operation safety checks are unavailable. Try again shortly."};
    admin=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const result=await admin.rpc("begin_workspace_operation",{p_user:user,p_id:token,p_kind:kind});
    if(result.error) return {error:"Operation safety checks are unavailable. Try again shortly."};
    if(result.data==="cancelled")return {error:"Stopped.",cancelled:true};
    if(result.data!=="running")return {error:kind==="add"?"Another Add is running or stopping. Wait for it to finish.":"This search is already running or has finished."};
    started=true;
    let polling=false;
    timer=setInterval(()=>{
      if(polling || controller.signal.aborted)return;
      polling=true;
      void Promise.resolve(admin!.rpc("workspace_operation_state",{p_user:user!,p_id:token})).then(({data,error})=>{
        if(error || data!=="running")controller.abort();
      }).catch(()=>controller.abort()).finally(()=>{polling=false;});
    },750);
    const resultValue=await context.run({kind,id:token,user,admin,signal:controller.signal},work);
    // A status outage after a commit must not hide the saved IDs from the caller.
    try {
      const finalState=await admin.rpc("workspace_operation_state",{p_user:user,p_id:token});
      if(finalState.data==="cancel_requested" || finalState.data==="cancelled")controller.abort();
    } catch { /* Polling and database fences already protect pending work. */ }
    return controller.signal.aborted?{...resultValue,cancelled:true}:resultValue;
  } catch(error) {
    failed=true;
    if(error instanceof OperationStopped || controller.signal.aborted)return {error:"Stopped.",cancelled:true};
    return {error:"Operation could not complete. Try again shortly."};
  } finally {
    if(timer)clearInterval(timer);
    if(started && admin && user) {
      try {
        const {error}=await admin.rpc("finish_workspace_operation",{p_user:user,p_id:token,p_failed:failed});
        if(error)console.warn("Workspace operation cleanup unavailable; its lock will expire.");
      } catch {console.warn("Workspace operation cleanup unavailable; its lock will expire.");}
    }
  }
}
