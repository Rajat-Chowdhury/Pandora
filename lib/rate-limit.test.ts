import { expect, test } from "vitest";

test("shared policies fail closed without trusting client limits or local memory", async () => {
 const {sharedRateLimit,saveCapacity}=await import("./rate-limit"); const calls:unknown[]=[];
 const db=(answer:unknown)=>({rpc:async(name:string,args:unknown)=>(calls.push([name,args]),answer)}) as never;
 expect(await sharedRateLimit(db({data:true}),"save")).toBe(true);
 expect(calls).toEqual([["check_rate_limit",{p_operation:"save"}]]);
 for(const response of [{data:false},{error:{message:"down"}},{data:null},{data:"true"}]) expect(await sharedRateLimit(db(response),"save")).toBe(false);
 expect(await sharedRateLimit({rpc:async()=>{throw Error("offline")}} as never,"save")).toBe(false);
 expect(await saveCapacity(db({data:""}))).toBeNull();
 expect(await saveCapacity(db({data:"Library full"}))).toBe("Library full");
 expect(await saveCapacity(db({error:{}}))).toMatch(/temporarily unavailable/);
});
