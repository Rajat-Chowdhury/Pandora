"use server";
import {createClient} from "@/lib/db";
import {removeThumbs} from "@/lib/thumbs";
import type {ResourceEdit} from "@/lib/offline-edits";
import type {Json} from "@/lib/database.types";
import {canonicalTag,slugifyTagPath,rootColor} from "@/lib/tags";

export async function replayEdit(edit:ResourceEdit):Promise<{ok:true;state:string}|{error:string}> {
  if(!edit || typeof edit.id!=="string" || typeof edit.item!=="string" || typeof edit.at!=="string"
    || JSON.stringify(edit).length>12000)return {error:"Invalid edit."};
  const supabase=await createClient();
  const {data,error}=await supabase.auth.getClaims();
  if(error || data?.claims.sub!==edit.account)return {error:"Sign in to the original account to sync these edits."};
  let value:Json=edit.value;
  const roots:Record<string,string>={};
  if(edit.field==="tags") {
    if(!Array.isArray(value) || value.length>10 || value.some(tag=>typeof tag!=="string" || tag.length>120))return {error:"Choose up to ten tags."};
    const {data:tags,error}=await supabase.from("tags").select("path");
    if(error)return {error:"Couldn't load tags. Retry sync."};
    let next=(tags??[]).filter(tag=>!tag.path.includes("/")).length;
    for(const tag of value as string[]){const root=slugifyTagPath(tag).split("/")[0];if(root && !tags?.some(tag=>tag.path===root) && !roots[root])roots[root]=rootColor(next++);}
    value=[...new Set((value as string[]).map(tag=>canonicalTag(slugifyTagPath(tag),(tags??[]).map(tag=>tag.path))).filter(Boolean))];
  }
  const {data:item}=edit.field==="delete"?await supabase.from("items").select("thumb_path").eq("id",edit.item).maybeSingle():{data:null};
  const result=await supabase.rpc("replay_resource_edit",{p_id:edit.id,p_item:edit.item,p_field:edit.field,p_value:value,p_at:edit.at,p_roots:roots});
  if(result.error)return {error:result.error.code==="P0001"?result.error.message:"Couldn't sync this edit. Retry shortly."};
  if(result.data==="applied" && item?.thumb_path)await removeThumbs(supabase,[item.thumb_path]);
  return {ok:true,state:result.data};
}
