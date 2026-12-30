import { afterEach, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./ai-work",()=>({withAiWork:async (_db:unknown,work:()=>Promise<unknown>)=>work()}));
const { adminRpc, configured } = vi.hoisted(() => ({ adminRpc: vi.fn(), configured: { ready: true } }));
vi.mock("./db", () => ({ adminDb: () => configured.ready ? { rpc: adminRpc } : undefined }));
const { classify, complete, redact, runAi } = await import("./ai");

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const respond = (status: number, body: unknown = {}) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

test("gateway HTTP errors map to what to do; a rejected key is never the user's problem", () => {
  expect([402, 429].map(classify)).toEqual(["quota", "quota"]);
  expect([400, 404].map(classify)).toEqual(["model", "model"]);
  expect([401, 403, 500, 503, undefined].map(classify)).toEqual(["unavailable", "unavailable", "unavailable", "unavailable", "unavailable"]);
});

test("network failures become 'unavailable', never a crash", async () => {
  vi.stubEnv("OMNIROUTE_URL", "https://ai.test/v1/");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
  await expect(complete("sys", "hi")).rejects.toMatchObject({ reason: "unavailable" });
});

test("a completion goes to Pandora's gateway with its key, and carries screenshots", async () => {
  vi.stubEnv("OMNIROUTE_URL", "https://ai.test/v1/"); vi.stubEnv("OMNIROUTE_KEY", "k");
  const fetch = respond(200, { choices: [{ message: { content: "OK" } }] });
  vi.stubGlobal("fetch", fetch);
  expect(await complete("sys", "hi", { images: [{ mediaType: "image/jpeg", data: "abc" }] })).toBe("OK");
  expect(fetch.mock.calls[0][0]).toBe("https://ai.test/v1/chat/completions");
  expect(fetch.mock.calls[0][1].headers.authorization).toBe("Bearer k");
  expect(fetch.mock.calls[0][1].body).toContain("data:image/jpeg;base64,abc");
});

test("provider errors are logged without anything that could be a key", () => {
  expect(redact('{"error": "Incorrect API key provided: sk-proj-abcdefghijklmnopqrstuvwxyz123"}')).toBe('{"error": "Incorrect API key provided: [redacted]"}');
  expect(redact("You exceeded your current quota")).toBe("You exceeded your current quota");
});

test("a stored personal key is never read or used (D-445)", async () => {
  vi.stubEnv("OMNIROUTE_URL", ""); vi.stubEnv("OMNIROUTE_KEY", "");
  const from = vi.fn(), fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect(await runAi({ from } as never, "sys", "hi")).toMatchObject({ ok: false, reason: "not_connected" });
  expect(from).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

test("Pandora AI reserves before fetching, releases failure and charges once with included repair", async () => {
  vi.stubEnv("OMNIROUTE_URL", "https://ai.test/v1"); vi.stubEnv("OMNIROUTE_KEY", "k");
  const supabase = { auth: { getClaims: async () => ({ data: { claims: { sub: "verified-user" } } }) } };
  let used=59; let held=false; let fail=true;
  const events: string[]=[];
  adminRpc.mockImplementation(async (name: string,args: { p_success?: boolean; p_user_id?: string }) => {
    events.push(name + (name === "finish_shared_ai" ? ":"+args.p_success : ""));
    if(name === "reserve_shared_ai") { expect(args.p_user_id).toBe("verified-user"); if(used+(held?1:0)>=60)return {data:null}; held=true;return {data:"reservation"}; }
    if(args.p_success) used++; held=false; return {data:true};
  });
  const fetch=vi.fn(async () => {events.push("fetch");return fail ? new Response("{}",{status:503}) : new Response(JSON.stringify({choices:[{message:{content:'{"ok":1}'}}]}),{status:200});});
  vi.stubGlobal("fetch",fetch);
  expect(await runAi(supabase as never,"sys","hi")).toMatchObject({ok:false,reason:"unavailable"});
  expect(used).toBe(59); expect(held).toBe(false);
  expect(events).toEqual(["reserve_shared_ai","fetch","fetch","finish_shared_ai:false"]);
  fail=false; events.length=0;
  expect(await runAi(supabase as never,"sys","hi")).toMatchObject({ok:true});
  expect(events).toEqual(["reserve_shared_ai","fetch","finish_shared_ai:true"]);
  expect(await runAi(supabase as never,"sys","hi",{repair:true})).toMatchObject({ok:true});
  expect(used).toBe(60);
  const calls=fetch.mock.calls.length;
  expect(await runAi(supabase as never,"sys","hi")).toMatchObject({ok:false,reason:"quota"});
  expect(fetch).toHaveBeenCalledTimes(calls);
  adminRpc.mockResolvedValue({error:{message:"unavailable"}});
  expect(await runAi(supabase as never,"sys","hi")).toMatchObject({ok:false,reason:"unavailable"});
  expect(fetch).toHaveBeenCalledTimes(calls);
  configured.ready = false;
  expect(await runAi(supabase as never,"sys","hi")).toMatchObject({ok:false,reason:"unavailable"});
  expect(fetch).toHaveBeenCalledTimes(calls);
});
