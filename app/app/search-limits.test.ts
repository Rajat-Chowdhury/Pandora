vi.mock("@/lib/ascii",()=>import("../../lib/ascii"));
vi.mock("@/lib/workspace-operation",()=>({withWorkspaceOperation:async (_db:unknown,_kind:unknown,_id:unknown,work:()=>Promise<unknown>)=>work(),checkOperation:()=>{},currentOperation:()=>undefined}));
vi.mock("@/lib/local-search",()=>import("../../lib/local-search"));
import { expect, test, vi } from "vitest";
const m=vi.hoisted(()=>({rate:vi.fn(),runJson:vi.fn()}));
vi.mock("@/lib/rate-limit",()=>({sharedRateLimit:m.rate,saveCapacity:vi.fn(),LIMIT_MESSAGE:"Try again"}));
vi.mock("@/lib/ai",()=>({runJson:m.runJson,SHARED_DAILY_CALLS:60}));
vi.mock("@/lib/link-preview",()=>({}));
vi.mock("@/lib/secret-box",()=>({}));
vi.mock("@/lib/ai-search",()=>import("../../lib/ai-search"));
vi.mock("@/lib/ai-tags",()=>({}));
vi.mock("@/lib/openrouter-usage",()=>({}));
vi.mock("@/lib/url",()=>({}));
vi.mock("./actions",()=>({}));
vi.mock("@/lib/thumb-src", () => ({}));
vi.mock("@/lib/thumbs", () => ({ removeThumbs: vi.fn() }));
vi.mock("@/lib/db",()=>({createClient:async()=>({
  rpc:async()=>({data:null}),
  auth:{getClaims:async()=>({data:{claims:{sub:"owner"}}})},
  from:()=>({select:()=>({order:()=>({limit:async()=>({data:[{id:"i",title:"Reference",url:"https://example.com",description:"",site_name:"Example",created_at:"2026-10-23",item_tags:[]}]})})})}),
})}));
import { smartSearch } from "./ai-actions";
test("search can spend all sixty uses in a minute; only the underlying daily allowance refuses the next",async()=>{
  m.runJson.mockResolvedValue({ok:true,value:{matches:[0],reading:"Reference"},model:"pandora-ai"});
  for(let i=0;i<60;i++) expect(await smartSearch("Newest references")).toMatchObject({ids:["i"]});
  expect(m.rate).not.toHaveBeenCalled();
  m.runJson.mockResolvedValue({ok:false,reason:"quota",message:"Daily allowance exhausted."});
  expect(await smartSearch("Newest references")).toMatchObject({error:expect.stringContaining("Daily allowance exhausted")});
});
