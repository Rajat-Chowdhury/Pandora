vi.mock("@/lib/ascii",()=>import("../../lib/ascii"));
vi.mock("@/lib/workspace-operation",()=>({withWorkspaceOperation:async (_db:unknown,_kind:unknown,_id:unknown,work:()=>Promise<unknown>)=>work(),checkOperation:()=>{},currentOperation:()=>({admin:{rpc:async (_name:string,args:{p_key:string;p_result:unknown})=>{m.cache.set(args.p_key,args.p_result);return {};}}})}));
vi.mock("@/lib/local-search",()=>import("../../lib/local-search"));
import { expect, test, vi } from "vitest";
const m=vi.hoisted(()=>({rate:vi.fn(),runJson:vi.fn(),cache:new Map<string,unknown>()}));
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
  rpc:async (_name:string,args:{p_key:string})=>({data:m.cache.get(args.p_key)??null}),
  auth:{getClaims:async()=>({data:{claims:{sub:"owner"}}})},
  from:()=>({select:()=>({order:()=>({limit:async()=>({data:[{id:"i",title:"Reference",url:"https://example.com",description:"",site_name:"Example",created_at:"2026-10-23",item_tags:[]}]})})})}),
})}));
import { smartSearch } from "./ai-actions";
test("repeated semantic searches return the completed account cache without calling AI again",async()=>{
 m.runJson.mockResolvedValue({ok:true,value:{matches:[0],reading:"Newest match"},model:"pandora-ai"});
 expect(await smartSearch("Newest references")).toMatchObject({ids:["i"]});
 expect(await smartSearch("  newest   references ")).toMatchObject({ids:["i"]});
 expect(m.runJson).toHaveBeenCalledTimes(1);
});
test("a supported literal search never calls AI",async()=>{
 m.runJson.mockClear();
 expect(await smartSearch("reference")).toMatchObject({ids:["i"],reading:expect.stringContaining("without AI")});
 expect(m.runJson).not.toHaveBeenCalled();
});
