import { beforeEach, expect, test, vi } from "vitest";
const m=vi.hoisted(()=>({claims:vi.fn(),limit:vi.fn(),from:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createClient:async()=>({auth:{getClaims:m.claims},from:m.from})}));
vi.mock("@/lib/rate-limit",()=>({sharedRateLimit:m.limit,LIMIT_MESSAGE:"Request limit or safety checks unavailable."}));
vi.mock("@/lib/export",()=>import("../../../lib/export"));
import { GET } from "./route";
beforeEach(()=>{vi.resetAllMocks();m.claims.mockResolvedValue({data:{claims:{sub:"owner"}}});});
test("exports authenticate and refuse unavailable/exhausted protection before reading any rows",async()=>{
  m.claims.mockResolvedValueOnce({data:null});
  expect((await GET(new Request("https://app.test/api/export"))).status).toBe(401);
  m.limit.mockResolvedValue(false);
  const response=await GET(new Request("https://app.test/api/export"));
  expect(response.status).toBe(429);expect(response.headers.get("cache-control")).toContain("no-store");
  expect(m.from).not.toHaveBeenCalled();
});
