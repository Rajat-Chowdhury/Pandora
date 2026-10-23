import { beforeEach, afterEach, expect, test, vi } from "vitest";
const m=vi.hoisted(()=>({rpc:vi.fn(),claims:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({rpc:m.rpc})}));
import { withAiWork } from "./ai-work";
const db={auth:{getClaims:m.claims}} as never;
beforeEach(()=>{
  vi.stubEnv("SUPABASE_SECRET_KEY","server");vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://db.test");
  m.claims.mockResolvedValue({data:{claims:{sub:"verified-user"}}});
  m.rpc.mockReset().mockImplementation(async(name)=>({data:name==="begin_ai_work"?"lease":null}));
});
afterEach(()=>vi.unstubAllEnvs());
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
  vi.stubEnv("SUPABASE_SECRET_KEY","");
  expect(await withAiWork(db,work)).toMatchObject({ok:false});
  expect(work).not.toHaveBeenCalled();
});
