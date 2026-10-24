"use client";

import {Sparkles} from "lucide-react";
import {toast} from "sonner";
import {retagWithAi} from "@/app/app/ai-actions";
import {announceAiResult} from "@/lib/ai-notice";
import {useWorkspaceOperation} from "@/components/workspace-operation";
import {Breathe} from "@/components/ui/breathe";
import {Button} from "@/components/ui/button";

export function useRetag(itemId:string, demo?:()=>Promise<{tags:string[]}|{error:string}>) {
  const operation=useWorkspaceOperation("retag",itemId);
  const run=async(done:(tags:string[])=>void)=>{
    if(operation.operation)return operation.stop();
    const id=operation.begin();
    if(!id)return;
    try {
      const result=await (demo?demo():retagWithAi(itemId,id));
      if(operation.wasStopped(id) || ("cancelled" in result && result.cancelled))return;
      if(!demo)announceAiResult(result);
      if("error" in result)return void toast.error(result.error);
      done(result.tags);
    } catch {toast.error("Couldn't retag this link. Try again.");}
    finally {operation.finish(id);}
  };
  return {run,retagging:!!operation.operation,stopping:operation.operation?.status==="cancel_requested"};
}

export function RetagButton({retagging,stopping,onClick,disabled=false,label="Retag with AI",compact=false}:{retagging:boolean;stopping:boolean;onClick:()=>void;disabled?:boolean;label?:string;compact?:boolean}) {
  return <Button type="button" variant={compact?"ghost":"outline"} size="sm" className={`${compact?"":"w-full"} gap-1.5 text-foreground`} disabled={stopping || (disabled && !retagging)} onClick={onClick} aria-label={retagging?"Cancel retagging":label}>
    {retagging?<Breathe size={16}/>:<Sparkles aria-hidden className="size-3.5"/>}
    <span role={retagging?"status":undefined}>{stopping?"Stopping…":retagging?"Retagging, click to cancel":label}</span>
  </Button>;
}
