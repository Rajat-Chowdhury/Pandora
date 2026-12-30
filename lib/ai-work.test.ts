import { beforeEach, expect, test, vi } from "vitest";
const m=vi.hoisted(()=>({rpc:vi.fn(),claims:vi.fn(),ready:true}));
vi.mock("server-only",()=>({}));
vi.mock("./db",()=>({adminDb:()=>m.ready?{rpc:m.rpc}:undefined}));
import { withAiWork } from "./ai-work";
const db={auth:{getClaims:m.claims}} as never;
beforeEach(()=>{
  m.ready=true;
  m.claims.mockResolvedValue({data:{claims:{sub:"verified-user"}}});
  m.rpc.mockReset().mockImplementation(async(name)=>({data:name==="begin_ai_work"?"lease":null}));
});
test("verifies identity, leases before work and releases success or thrown failures",async()=>{
  const work=vi.fn(async()=>({ok:true as const,text:"OK",model:"personal"}));
  expect(await withAiWork(db,work)).toMatchObject({ok:true});
  expect(m.rpc.mock.calls).toEqual([["begin_ai_work",{p_user_id:"verified-user"}],["end_ai_work",{p_id:"lease"}]]);
  expect(await withAiWork(db,async()=>{throw Error("failure");})).toMatchObject({ok:false});
  expect(m.rpc).toHaveBeenLastCalledWith("end_ai_work",{p_id:"lease"});
});
test("unavailable protection or exhausted in-flight leases never reaches the provider",async()=>{
  const work=vi.fn();
  for(const response of [{data:null},{error:{message:"down"}},{data:false}]) {
    m.rpc.mockResolvedValueOnce(response);
    expect(await withAiWork(db,work)).toMatchObject({ok:false,reason:"unavailable"});
  }
  m.claims.mockResolvedValueOnce({data:null});
  expect(await withAiWork(db,work)).toMatchObject({ok:false});
  m.ready=false;
  expect(await withAiWork(db,work)).toMatchObject({ok:false});
  expect(work).not.toHaveBeenCalled();
});
