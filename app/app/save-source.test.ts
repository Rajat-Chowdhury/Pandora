import { beforeEach, expect, test, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/workspace-operation",()=>({withWorkspaceOperation:async (_db:unknown,_kind:unknown,_id:unknown,work:()=>Promise<unknown>)=>work(),checkOperation:()=>{},currentOperation:()=>({id:"operation",admin:{rpc:m.rpc}})}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/export", () => ({}));
vi.mock("@/lib/library", () => import("../../lib/library"));
vi.mock("@/lib/url", () => import("../../lib/url"));
vi.mock("@/lib/tags", () => import("../../lib/tags"));
vi.mock("@/lib/link-preview", () => ({ getPreview: async () => ({ title: "Public", description: "" }), storeThumbnail: vi.fn() }));
vi.mock("@/lib/link-health", () => ({}));
vi.mock("@/lib/safe-fetch", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ sharedRateLimit: async () => true, saveCapacity: async () => null }));
vi.mock("@/lib/thumb-src", () => ({}));
vi.mock("@/lib/thumbs", () => ({ removeThumbs: vi.fn() }));
vi.mock("@/lib/db", () => ({ createClient: async () => ({
  auth: { getClaims: async () => ({ data: { claims: { sub: "user" } } }) },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({data:null}) }) }) }),
}) }));
import { saveItem } from "./actions";
beforeEach(()=>{m.rpc.mockReset().mockResolvedValue({data:"saved",error:null});});
test("all saves use the owned operation insert with distinct provenance",async()=>{
 for(const source of [undefined,"import"] as const)expect(await saveItem({url:"https://example.com/a",title:"Example",tags:[],source})).toEqual({id:"saved"});
 expect(m.rpc.mock.calls.map(([,args])=>args.p_item.save_source)).toEqual(["capture","import"]);
 expect(m.rpc.mock.calls[0]).toMatchObject(["insert_operation_item",{p_user:"user",p_operation:"operation"}]);
});
test("missing migrations and other insert failures refuse without an unguarded fallback",async()=>{
 for(const code of ["PGRST202","PGRST204","42501"]){
  m.rpc.mockClear().mockResolvedValue({data:null,error:{code,message:"not available"}});
  expect(await saveItem({url:"https://example.com/a",title:"Example",tags:[]})).toHaveProperty("error");expect(m.rpc).toHaveBeenCalledTimes(1);
 }
});
