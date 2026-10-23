import {expect,test,vi} from "vitest";
const m=vi.hoisted(()=>({stop:vi.fn(async()=>({charged:false})),status:vi.fn(async()=>({operations:[]}))}));
vi.mock("@/app/app/operation-actions",()=>({stopWorkspaceOperation:m.stop,workspaceOperationStatus:m.status}));
import {GET,POST} from "./route";
test("Stop rejects cross-origin requests and malformed bodies before touching an operation",async()=>{
  const request=(origin:string,body:string)=>new Request("https://pandora.test/api/workspace-operation",{method:"POST",headers:{origin,"content-type":"application/json"},body});
  expect((await POST(request("https://other.test","{}"))).status).toBe(403);
  expect((await POST(request("https://pandora.test","x".repeat(257)))).status).toBe(400);
  expect(m.stop).not.toHaveBeenCalled();
  expect(await (await POST(request("https://pandora.test",JSON.stringify({id:"owned-id",kind:"search"})))).json()).toEqual({charged:false});
  expect(m.stop).toHaveBeenCalledWith("owned-id","search");
  expect((await GET(new Request("https://pandora.test/api/workspace-operation?id=owned-id"))).headers.get("cache-control")).toContain("no-store");
});
