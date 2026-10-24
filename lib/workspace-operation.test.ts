import {afterEach,beforeEach,expect,test,vi} from "vitest";
const m=vi.hoisted(()=>({rpc:vi.fn(),claims:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({rpc:m.rpc})}));
import {withWorkspaceOperation,currentOperation,checkOperation,operationSignal} from "./workspace-operation";
const db={auth:{getClaims:m.claims}} as never;
const id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
beforeEach(()=>{
  vi.stubEnv("SUPABASE_SECRET_KEY","server");vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://db.test");
  m.claims.mockResolvedValue({data:{claims:{sub:"owner"}}});
  m.rpc.mockReset().mockImplementation(async name=>({data:name==="finish_workspace_operation"?null:"running"}));
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});
test("owns the context, reuses nested work and always releases its Add lock",async()=>{
  expect(await withWorkspaceOperation(db,"add",id,async()=>{
    expect(currentOperation()).toMatchObject({id,user:"owner"});
    return withWorkspaceOperation(db,"add",undefined,async()=>({saved:["committed"]}));
  })).toEqual({saved:["committed"]});
  expect(m.rpc.mock.calls.filter(([name])=>name==="begin_workspace_operation")).toHaveLength(1);
  expect(m.rpc).toHaveBeenLastCalledWith("finish_workspace_operation",{p_user:"owner",p_id:id,p_failed:false});
  expect(currentOperation()).toBeUndefined();
});
test("invalid IDs, unavailable protection, busy Adds and early stops never run work",async()=>{
  const work=vi.fn();
  await withWorkspaceOperation(db,"add","bad",work);
  for(const data of ["busy","cancelled",null]){
    m.rpc.mockResolvedValueOnce({data});await withWorkspaceOperation(db,"add",id,work);
  }
  vi.stubEnv("SUPABASE_SECRET_KEY","");await withWorkspaceOperation(db,"add",id,work);
  expect(work).not.toHaveBeenCalled();
});
test("a stop aborts pending IO and prevents subsequent work",async()=>{
  vi.useFakeTimers();
  m.rpc.mockImplementation(async name=>({data:name==="workspace_operation_state"?"cancel_requested":"running"}));
  const result=withWorkspaceOperation(db,"search",id,async()=>{
    const signal=operationSignal(30000);
    await new Promise<void>(resolve=>signal.addEventListener("abort",()=>resolve(),{once:true}));
    checkOperation();return {ids:["must-not-return"]};
  });
  await vi.advanceTimersByTimeAsync(751);
  expect(await result).toEqual({error:"Stopped.",cancelled:true});
  expect(m.rpc).toHaveBeenLastCalledWith("finish_workspace_operation",{p_user:"owner",p_id:id,p_failed:true});
});

test("retag uses the same owned cancellation context",async()=>{
  expect(await withWorkspaceOperation(db,"retag",id,async()=>{
    expect(currentOperation()?.kind).toBe("retag");return {tags:["motion"]};
  })).toEqual({tags:["motion"]});
  expect(m.rpc).toHaveBeenCalledWith("begin_workspace_operation",{p_user:"owner",p_id:id,p_kind:"retag"});
});
test("keeps committed IDs when Stop wins at completion or final status goes offline",async()=>{
  m.rpc.mockImplementation(async name=>({data:name==="workspace_operation_state"?"cancel_requested":"running"}));
  expect(await withWorkspaceOperation(db,"add",id,async()=>({added:["saved"]}))).toEqual({added:["saved"],cancelled:true});
  m.rpc.mockImplementation(async name=>{if(name==="workspace_operation_state")throw Error("offline");return {data:"running"};});
  expect(await withWorkspaceOperation(db,"add",id,async()=>({added:["saved"]}))).toEqual({added:["saved"]});
});
