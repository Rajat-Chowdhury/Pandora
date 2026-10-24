"use server";
import {createClient} from "@/lib/supabase/server";
import {createClient as adminClient} from "@supabase/supabase-js";
import type {Database} from "@/lib/database.types";
import {validOperationId,type OperationKind} from "@/lib/workspace-operation";
import {sharedRateLimit,LIMIT_MESSAGE} from "@/lib/rate-limit";

export async function workspaceOperationStatus(ids:string[]) {
  if(!Array.isArray(ids) || ids.length>5 || ids.some(id=>!validOperationId(id)))return {error:"Invalid operations."};
  try {
    const supabase=await createClient();
    const auth=await supabase.auth.getClaims();
    if(auth.error || !auth.data?.claims.sub)return {operations:[]};
    const {data,error}=await supabase.rpc("workspace_operation_status",{p_ids:ids});
    return error?{error:"Operation status unavailable."}:{operations:data??[]};
  } catch {return {error:"Operation status unavailable."};}
}

export async function stopWorkspaceOperation(id:string,kind:OperationKind):Promise<{error?:string;charged?:boolean}> {
  if(!validOperationId(id) || !["add","search","retag"].includes(kind))return {error:"Invalid operation."};
  const supabase=await createClient();
  const auth=await supabase.auth.getClaims();const user=auth.data?.claims.sub;
  if(auth.error || !user)return {error:"Sign in again to stop this operation."};
  if(!await sharedRateLimit(supabase,"save"))return {error:LIMIT_MESSAGE};
  const key=process.env.SUPABASE_SECRET_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!key || !url)return {error:"Stopping is temporarily unavailable. Try again."};
  try {
    const admin=adminClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await admin.rpc("cancel_workspace_operation",{p_user:user,p_id:id,p_kind:kind});
    if(error || !data?.length)return {error:"Could not stop this operation. It may have finished."};
    return {charged:data[0].charged};
  } catch {return {error:"Could not stop this operation. Try again."};}
}
