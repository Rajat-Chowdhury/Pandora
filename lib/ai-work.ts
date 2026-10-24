import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { AiResult } from "./ai";

/** Shared in-flight leases, not a per-minute search quota. Crash holds expire after ten minutes. */
export async function withAiWork(supabase: SupabaseClient<Database>, work: () => Promise<AiResult>): Promise<AiResult> {
  const unavailable: AiResult={ok:false,reason:"unavailable",message:"AI safety checks are temporarily unavailable. Please try again shortly."};
  let admin: SupabaseClient<Database> | undefined;
  let token: string | undefined;
  try {
    const {data,error}=await supabase.auth.getClaims();
    const key=process.env.SUPABASE_SECRET_KEY, url=process.env.NEXT_PUBLIC_SUPABASE_URL;
    if(error || !data?.claims.sub)return {...unavailable,message:"Sign in again to use AI."};
    if(!key || !url){console.warn("AI safety configuration missing.");return unavailable;}
    admin=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const lease=await admin.rpc("begin_ai_work",{p_user_id:data.claims.sub});
    if(lease.error){console.warn("AI safety lease unavailable.",lease.error.code);return unavailable;}
    if(typeof lease.data!=="string" || !lease.data)return {...unavailable,message:"Your other AI requests are still running. Wait for one to finish."};
    token=lease.data;
    return await work();
  } catch {return unavailable;}
  finally {
    if(token && admin) {
      try {
        const {error}=await admin.rpc("end_ai_work",{p_id:token});
        if(error) console.warn("AI work lease cleanup unavailable; the hold will expire.");
      } catch {console.warn("AI work lease cleanup unavailable; the hold will expire.");}
    }
  }
}
