import {createClient} from "@/lib/supabase/server";

export async function GET() {
  const supabase=await createClient();
  const {data,error}=await supabase.auth.getClaims();
  const headers={"Cache-Control":"private, no-store"};
  if(error || !data?.claims.sub)return Response.json({error:"Sign in again to sync."},{status:401,headers});
  const result=await supabase.rpc("workspace_revision");
  return result.error?Response.json({error:"Sync unavailable."},{status:503,headers}):Response.json({version:result.data},{headers});
}
