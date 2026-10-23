import { expect, test } from "vitest";
import { rateLimit } from "./rate-limit";

test("allows up to the limit per window, then recovers", () => {
  const key = "user-1";
  expect([1, 2, 3].map((i) => rateLimit(key, 2, 1000, i))).toEqual([true, true, false]);
  expect(rateLimit(key, 2, 1000, 1002)).toBe(true); // first call aged out
  expect(rateLimit("user-2", 2, 1000, 3)).toBe(true); // keys are independent
});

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
