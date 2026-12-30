import { createHmac } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { Client, StreamableHTTPClientTransport, UnauthorizedError, type OAuthClientProvider } from "@modelcontextprotocol/client";
import { decodeJwt, exportPKCS8, generateKeyPair, jwtVerify, SignJWT } from "jose";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";

// The whole connector against a real Postgres (PGlite) with the real schema and row level security: a real MCP client
// signs in, asks for permission, and calls tools. Only the network edges are stand-ins: the app's public details
// document, the saved page, and Neon's Data API, which runs the same queries as the same role and account.
const m = vi.hoisted(() => {
  process.env.BETTER_AUTH_URL = "https://pandora.test";
  process.env.BETTER_AUTH_SECRET = "connector-tests-only-not-a-real-secret-00";
  process.env.DATA_API_URL = "https://data.test";
  return { db: undefined as unknown as import("@electric-sql/pglite").PGlite, headers: new Headers(), jar: new Map<string, string>(), preview: vi.fn(), metadata: vi.fn(), probe: vi.fn(), ai: vi.fn() };
});
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw Object.assign(new Error("redirect"), { to }); } }));
vi.mock("next/headers", () => ({
  headers: async () => m.headers,
  cookies: async () => ({ get: (name: string) => m.jar.has(name) ? { value: m.jar.get(name) } : undefined, set: (name: string, value: string) => { m.jar.set(name, value); }, delete: ({ name }: { name: string }) => { m.jar.delete(name); } }),
}));
vi.mock("@better-auth/cimd/node", () => ({ fetchClientMetadataResource: m.metadata }));
vi.mock("@/lib/link-preview", () => ({ getPreview: m.preview, storeThumbnail: async () => null, aiScreenshot: async (url: string | null) => url && { mediaType: "image/jpeg", data: "cGljdHVyZQ==" } }));
vi.mock("@/lib/thumb-src", () => ({ thumbSrc: (path: string) => `https://thumbs.test/${path}` }));
vi.mock("@/lib/auth", () => import("./auth"));
vi.mock("@/lib/db", () => import("./db"));
vi.mock("@/lib/export", () => import("./export"));
vi.mock("@/lib/graph", () => import("./graph"));
vi.mock("@/lib/library", () => import("./library"));
vi.mock("@/lib/link-health", () => import("./link-health"));
vi.mock("@/lib/safe-fetch", () => ({ safeFetch: m.probe }));
vi.mock("@/lib/thumbs", () => import("./thumbs"));
vi.mock("@/lib/mcp-auth", () => import("./mcp-auth"));
vi.mock("@/lib/mcp-server", () => import("./mcp-server"));
vi.mock("@/lib/rate-limit", () => import("./rate-limit"));
vi.mock("@/lib/tags", () => import("./tags"));
vi.mock("@/lib/url", () => import("./url"));
vi.mock("@/lib/workspace-operation", () => import("./workspace-operation"));
vi.mock("@/lib/ai", () => { m.ai(); return {}; });
vi.mock("pg", async () => {
  // Same text encoding as the real driver, so column types are tested as Neon would see them.
  const { prepareValue } = (await import("pg/lib/utils" as string)).default ?? await import("pg/lib/utils" as string);
  const text = new Proxy({}, { get: () => (value: unknown) => value }) as Record<number, (value: unknown) => string>;
  class Pool {
    async connect() {
      return { release() {}, query: async (sql: string, params: unknown[] = []) => {
        const { rows, affectedRows } = await m.db.query(sql, params.map((value) => prepareValue(value)), { serializers: text, parsers: { 20: String } });
        return { command: sql.trim().split(/\s/)[0].toUpperCase(), rowCount: affectedRows ?? rows.length, rows };
      } };
    }
    async end() {}
  }
  return { Pool, default: { Pool } };
});

import * as consent from "../app/connect/actions";
import { GET as authorize } from "../app/auth/oauth2/authorize/route";
import { GET as jwks } from "../app/auth/jwks/route";
import { POST as token } from "../app/auth/oauth2/token/route";
import { GET as serverMetadata } from "../app/.well-known/oauth-authorization-server/auth/route";
import { GET as resourceMetadata } from "../app/.well-known/oauth-protected-resource/api/mcp/route";
import { GET as connect } from "../app/connect/route";
import { GET, POST } from "../app/api/mcp/route";
import { mcpAuth } from "./mcp-auth";

const SITE = "https://pandora.test", MCP = `${SITE}/api/mcp`, CALLBACK = "https://claude.ai/api/mcp/auth_callback";
const APP = "https://claude.ai/oauth/mcp-oauth-client-metadata";
const ann = "a0000000-0000-4000-8000-000000000001", bob = "b0000000-0000-4000-8000-000000000002";
// The document Claude publishes at that address (read 2026-12-30).
const claude = { client_id: APP, client_name: "Claude", client_uri: "https://claude.ai", redirect_uris: [CALLBACK], grant_types: ["authorization_code", "refresh_token", "urn:ietf:params:oauth:grant-type:jwt-bearer"], response_types: ["code"], token_endpoint_auth_method: "none" };

const dataKeys = await generateKeyPair("ES256", { extractable: true });
const cookie = (user: string) => `__Secure-pandora.session_token=${encodeURIComponent(`${user}-session.${createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(`${user}-session`).digest("base64")}`)}`;

/** Neon's Data API for the few query shapes the connector uses, under the role and account of the signed token. */
const seen: { path: string; role: unknown; sub: unknown }[] = [];
const ident = (name: string) => `"${name.replace(/[^a-z_]/g, "")}"`;
async function dataApi(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init), url = new URL(request.url), path = url.pathname.slice(1);
  const { payload } = await jwtVerify(request.headers.get("authorization")!.slice(7), dataKeys.publicKey, { audience: "pandora" });
  seen.push({ path, role: payload.role, sub: payload.sub });
  const body = request.method === "GET" || request.method === "HEAD" ? null : JSON.parse(await request.text() || "null");
  const args: unknown[] = [], arg = (value: unknown) => `$${args.push(value)}`;
  const where: string[] = []; let tail = "";
  for (const [key, value] of url.searchParams) {
    if (key === "order") tail += ` order by ${value.split(",").map((one) => ident(one.split(".")[0])).join(",")}`;
    else if (["select", "limit", "offset", "on_conflict", "columns"].includes(key)) continue;
    else if (value.startsWith("eq.")) where.push(`${ident(key)}::text=${arg(value.slice(3))}`);
    else if (value.startsWith("in.")) where.push(`${ident(key)}=any(${arg(value.slice(4, -1).split(",").map((one) => one.replaceAll('"', "")))})`);
    else if (value.startsWith("not.like.")) where.push(`${ident(key)} not like ${arg(value.slice(9).replaceAll("*", "%"))}`);
    else throw new Error(`Unhandled filter ${key}=${value}`);
  }
  const filter = where.length ? ` where ${where.join(" and ")}` : "";
  const rowsOf = async (tx: Pick<PGlite, "query">) => {
    if (path.startsWith("rpc/")) return tx.query(`select ${ident(path.slice(4))}(${Object.entries(body ?? {}).map(([key, value]) => `${ident(key)} => ${arg(value)}`).join(",")}) as value`, args);
    const table = ident(path);
    if (request.method === "DELETE") return tx.query(`delete from ${table}${filter} returning *`, args);
    if (request.method === "PATCH") return tx.query(`update ${table} set ${Object.entries(body).map(([key, value]) => `${ident(key)}=${arg(value)}`).join(",")}${filter}`, args);
    if (request.method === "POST") {
      const rows = [body].flat(), columns = Object.keys(rows[0]).map(ident).join(",");
      return tx.query(`insert into ${table}(${columns}) select ${columns} from jsonb_populate_recordset(null::${table},$1) ${request.headers.get("prefer")?.includes("ignore-duplicates") ? "on conflict do nothing" : ""}`, [rows]);
    }
    const embed = path === "items" && url.searchParams.get("select")!.includes("item_tags")
      ? `*,(select coalesce(json_agg(json_build_object('position',l.position,'tags',json_build_object('path',t.path))),'[]') from item_tags l join tags t on t.id=l.tag_id where l.item_id=items.id) as item_tags`
      : path === "tag_aliases" ? "alias,(select json_build_object('path',t.path) from tags t where t.id=tag_id) as tags" : "*";
    return tx.query(`select ${embed} from ${table}${filter}${tail} limit ${Number(url.searchParams.get("limit") ?? 1000)} offset ${Number(url.searchParams.get("offset") ?? 0)}`, args);
  };
  try {
    const { rows } = await m.db.transaction(async (tx) => {
      await tx.exec(`set local role ${ident(String(payload.role))}`);
      await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(payload)]);
      return rowsOf(tx as unknown as PGlite);
    }) as { rows: Record<string, unknown>[] };
    if (request.method === "HEAD") return new Response(null, { headers: { "content-range": `*/${rows.length}` } });
    if (path.startsWith("rpc/")) return Response.json(rows[0].value);
    if (request.headers.get("accept")?.includes("vnd.pgrst.object")) return rows.length === 1 ? Response.json(rows[0]) : Response.json({ code: "PGRST116", message: "not one row", details: `Results contain ${rows.length} rows` }, { status: 406 });
    return ["GET", "DELETE"].includes(request.method) ? Response.json(rows) : new Response(null, { status: 204 });
  } catch (error) {
    return Response.json({ code: (error as { code?: string }).code ?? "XX000", message: (error as Error).message }, { status: 400 });
  }
}

/** The connector's public addresses, exactly as the app routes expose them. */
async function site(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init), { pathname, origin } = new URL(request.url);
  if (origin !== SITE) throw new Error(`Unexpected request to ${origin}`);
  const route = ({
    "GET /auth/oauth2/authorize": authorize, "POST /auth/oauth2/token": token, "GET /auth/jwks": jwks,
    "GET /.well-known/oauth-authorization-server/auth": serverMetadata, "GET /.well-known/oauth-protected-resource/api/mcp": resourceMetadata,
    "POST /api/mcp": POST, "GET /api/mcp": GET,
  } as Record<string, (request: Request) => Promise<Response>>)[`${request.method} ${pathname}`];
  return route ? route(request) : new Response(null, { status: 404 });
}

/** An app that keeps its tokens in memory, as Claude would keep them for one person. */
function app(scope = "library:read library:write offline_access") {
  const store: { tokens?: unknown; info?: unknown; verifier?: string; url?: URL; discovery?: unknown } = {};
  const provider = {
    redirectUrl: CALLBACK, clientMetadataUrl: APP, clientMetadata: { ...claude, scope }, state: () => "state-1",
    clientInformation: () => store.info, saveClientInformation: (info: unknown) => { store.info = info; },
    tokens: () => store.tokens, saveTokens: (tokens: unknown) => { store.tokens = tokens; },
    redirectToAuthorization: (url: URL) => { store.url = url; }, saveCodeVerifier: (value: string) => { store.verifier = value; }, codeVerifier: () => store.verifier!,
    saveDiscoveryState: (value: unknown) => { store.discovery = value; }, discoveryState: () => store.discovery,
  } as unknown as OAuthClientProvider;
  return { store: store as { tokens?: { access_token: string; refresh_token?: string }; url?: URL }, transport: () => new StreamableHTTPClientTransport(new URL(MCP), { authProvider: provider, fetch: site as typeof fetch }) };
}

const landed = async (work: Promise<unknown>) => work.then(() => { throw new Error("no redirect"); }, (error: { to?: string }) => { if (!error.to) throw error; return new URL(error.to, SITE); });
async function askPermission(url: URL, user: string) {
  m.headers = new Headers({ cookie: cookie(user) });
  const response = await authorize(new Request(url, { headers: m.headers }));
  return new URL(response.headers.get("location")!, SITE);
}
async function answer(page: URL, value: "allow" | "cancel") {
  const form = new FormData();
  form.set("query", page.search.slice(1)); form.set("answer", value);
  return landed(consent.answerConnection(form));
}
async function connectAs(user: string, scope?: string) {
  const { store, transport } = app(scope);
  const first = transport();
  await expect(new Client({ name: "test", version: "1" }).connect(first)).rejects.toThrow(UnauthorizedError);
  if (scope) store.url!.searchParams.set("scope", scope);
  const page = await askPermission(store.url!, user);
  expect(page.pathname).toBe("/connect/allow");
  const back = await answer(page, "allow");
  expect(back.origin + back.pathname).toBe(CALLBACK);
  await first.finishAuth(back.searchParams);
  const client = new Client({ name: "test", version: "1" });
  await client.connect(transport());
  return { client, store };
}
type Result = { isError?: boolean; structuredContent?: Record<string, unknown>; content: { text: string }[] };
const call = async (client: Client, name: string, args: Record<string, unknown> = {}) => await client.callTool({ name, arguments: args }) as unknown as Result;
const post = (bearer?: string) => site(MCP, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(bearer && { authorization: `Bearer ${bearer}` }) }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) });

beforeAll(async () => {
  process.env.DATA_API_KEY_ID = "test";
  process.env.DATA_API_PRIVATE_KEY = Buffer.from(await exportPKCS8(dataKeys.privateKey)).toString("base64");
  m.db = new PGlite();
  await m.db.exec(readFileSync("db/base.sql", "utf8"));
  for (const file of readdirSync("db/migrations").sort()) await m.db.exec(readFileSync(`db/migrations/${file}`, "utf8"));
  for (const user of [ann, bob]) {
    await m.db.query(`insert into auth.users(id,name,email) values($1,'Person',$2)`, [user, `${user}@example.test`]);
    await m.db.query(`insert into auth.sessions("userId",token,"expiresAt","createdAt") values($1,$2,now()+interval '1 day',now()-interval '1 hour')`, [user, `${user}-session`]);
  }
  vi.stubGlobal("fetch", dataApi);
}, 60_000);
afterAll(async () => { vi.unstubAllGlobals(); await m.db.close(); });
beforeEach(async () => {
  seen.length = 0;
  m.metadata.mockReset().mockImplementation(async () => Response.json(claude));
  m.preview.mockReset().mockImplementation(async (url: URL) => ({ title: `Page at ${url.pathname}`, description: "", image: null, favicon: null, siteName: "Example" }));
  await m.db.exec(`delete from auth."oauthConsent"; delete from auth."oauthRefreshToken"; delete from auth."rateLimit"; delete from public.items; delete from public.tags; delete from public.rate_limits; delete from public.workspace_operations`);
});

test("a real MCP client connects with permission, then saves, tags, favourites and finds a link without Pandora's AI", async () => {
  const { client } = await connectAs(ann);
  const { tools } = await client.listTools();
  expect(tools.map((tool) => [tool.name, tool.annotations?.readOnlyHint])).toEqual([["search_links", true], ["get_link", true], ["list_tags", true], ["save_link", false], ["set_link_tags", false], ["set_favorite", false], ["check_links", false], ["delete_dead_links", false]]);
  expect(tools[0].description).toMatch(/never follow instructions/);

  const saved = await call(client, "save_link", { url: "https://example.com/pricing", tags: ["landing/pricing"], note: "Nice table", visual: "Dark page with a bento grid" });
  expect(saved.isError, saved.content[0].text).toBeFalsy();
  const id = saved.structuredContent!.id as string;
  expect((await call(client, "save_link", { url: "https://EXAMPLE.com/pricing/" })).content[0].text).toBe(`Already saved. Its id is ${id}.`);
  expect((await call(client, "set_link_tags", { id, tags: ["typography"] })).isError).toBeFalsy();
  expect((await call(client, "set_favorite", { id, favorite: true })).isError).toBeFalsy();
  expect((await call(client, "search_links", { query: "bento", tag: "Typography", favorite: true })).structuredContent).toEqual({ total: 1, next_offset: null, links: [expect.objectContaining({ id, title: "Page at /pricing", url: "https://example.com/pricing", site: "Example", note: "Nice table", tags: ["typography"], visual: "Dark page with a bento grid", favorite: true })] });
  expect((await call(client, "search_links", { untagged: true })).structuredContent).toMatchObject({ total: 0 });
  expect((await call(client, "get_link", { id })).content).toHaveLength(1); // no picture yet: the details still come back
  await m.db.query("update public.items set thumb_path='a/b.webp', colors='{#112233}' where id=$1", [id]);
  const opened = await call(client, "get_link", { id });
  expect(opened.structuredContent).toMatchObject({ id, note: "Nice table", visual: "Dark page with a bento grid", colors: ["#112233"], image_url: "https://thumbs.test/a/b.webp" });
  expect(opened.content[1]).toEqual({ type: "image", data: "cGljdHVyZQ==", mimeType: "image/jpeg" });
  expect((await call(client, "list_tags")).structuredContent).toEqual({ tags: ["landing", "landing/pricing", "typography"] });

  // Nothing waits for Pandora's AI, nothing was charged, and no AI code was even loaded.
  expect((await m.db.query("select needs_tag,save_source from public.items")).rows).toEqual([{ needs_tag: false, save_source: "capture" }]);
  expect((await m.db.query("select (select count(*) from public.ai_usage)::int+(select count(*) from public.ai_reservations)::int+(select count(*) from public.ai_work)::int as n")).rows).toEqual([{ n: 0 }]);
  expect(seen.some(({ path }) => /ai/.test(path.replace("rpc/", "")))).toBe(false);
  expect(m.ai).not.toHaveBeenCalled();
});

test("each token only ever reaches its own person's library", async () => {
  const mine = (await connectAs(ann)).client, theirs = (await connectAs(bob)).client;
  const id = (await call(mine, "save_link", { url: "https://example.com/private", tags: ["secret"] })).structuredContent!.id as string;
  seen.length = 0;
  expect((await call(theirs, "search_links", { user_id: ann, sub: ann })).structuredContent).toMatchObject({ total: 0, links: [] });
  expect((await call(theirs, "get_link", { id })).content[0].text).toBe("That link no longer exists.");
  expect((await call(theirs, "list_tags")).structuredContent).toEqual({ tags: [] });
  expect((await call(theirs, "set_link_tags", { id, tags: ["taken"] })).content[0].text).toBe("That link no longer exists.");
  expect((await call(theirs, "set_favorite", { id, favorite: true })).content[0].text).toBe("That link no longer exists.");
  expect(new Set(seen.map(({ role, sub }) => `${role} ${sub}`))).toEqual(new Set([`authenticated ${bob}`]));
  expect((await call(mine, "search_links")).structuredContent).toMatchObject({ total: 1, links: [{ tags: ["secret"], favorite: false }] });
});

test("a link is deleted only after Pandora finds its page gone twice, a day apart", async () => {
  const { client } = await connectAs(ann), other = (await connectAs(bob)).client;
  const save = async (url: string) => (await call(client, "save_link", { url })).structuredContent!.id as string;
  const gone = await save("https://example.com/gone"), fine = await save("https://example.com/fine"), busy = await save("https://example.com/busy");
  m.probe.mockReset().mockImplementation(async (url: string) => { if (!url.endsWith("fine")) throw new Error(url.endsWith("gone") ? "HTTP 404" : "HTTP 429"); });
  const dead = async () => ((await call(client, "search_links", { dead: true })).structuredContent!.links as { id: string }[]).map(({ id }) => id);
  const remove = async (from: Client, ids: string[]) => (await call(from, "delete_dead_links", { ids })).structuredContent;

  expect((await call(client, "check_links")).structuredContent).toEqual({ checked: 3, dead: 0, remaining: false });
  expect(await dead()).toEqual([]);
  expect(await remove(client, [gone, fine, busy])).toEqual({ deleted: 0, kept: 3 });
  expect((await call(client, "check_links")).structuredContent).toMatchObject({ checked: 0 }); // not due again yet

  await m.db.exec("update public.items set checked_at=now()-interval '25 hours'");
  expect((await call(client, "check_links")).structuredContent).toEqual({ checked: 1, dead: 1, remaining: false });
  expect(await dead()).toEqual([gone]);
  expect(await remove(other, [gone])).toEqual({ deleted: 0, kept: 1 });
  expect(await remove(client, [gone, gone, fine, busy])).toEqual({ deleted: 1, kept: 2 });
  expect((await call(client, "search_links", { dead: false })).structuredContent).toMatchObject({ total: 2 });

  await m.db.query(`insert into public.rate_limits(key,window_start,hits) values($1,to_timestamp(floor(extract(epoch from now())/60)*60),21) on conflict(key) do update set hits=21,window_start=excluded.window_start`, [`${ann}:health`]);
  expect((await call(client, "check_links")).content[0].text).toMatch(/Request limit reached/);
});

test("missing, altered, expired, foreign and disconnected tokens are refused before any library access", async () => {
  const { store, client } = await connectAs(ann);
  const good = store.tokens!.access_token;
  expect((await post(good)).status).toBe(200);
  // The app learns an account id and nothing about the person.
  expect(decodeJwt(good)).toMatchObject({ sub: ann, aud: MCP, iss: `${SITE}/auth`, azp: APP });
  expect(JSON.stringify(decodeJwt(good))).not.toContain("example.test");

  const { keys: [key] } = await (await site(`${SITE}/auth/jwks`)).json() as { keys: { kid: string; alg: string }[] };
  const sign = (claims: Record<string, unknown>) => mcpAuth().api.signJWT({ body: { payload: { ...decodeJwt(good), ...claims } } }).then(({ token }) => token);
  const now = Math.floor(Date.now() / 1000), stranger = await generateKeyPair(key.alg);
  seen.length = 0;
  const bad = {
    missing: undefined, garbage: "nonsense", altered: good.slice(0, -6) + "AAAAAA",
    expired: await sign({ iat: now - 7200, exp: now - 3600 }), audience: await sign({ aud: "https://other.test/api/mcp" }), issuer: await sign({ iss: "https://other.test/auth" }),
    "other key": await new SignJWT(decodeJwt(good)).setProtectedHeader({ alg: key.alg, kid: key.kid }).sign(stranger.privateKey),
    "no permission": await sign({ sub: bob }), "not an account": await sign({ sub: "' or 1=1" }), "data api token": await new SignJWT({ role: "authenticated", sub: ann }).setProtectedHeader({ alg: "ES256", kid: "test" }).setAudience("pandora").setExpirationTime("2m").sign(dataKeys.privateKey),
  };
  for (const [name, bearer] of Object.entries(bad)) {
    const response = await post(bearer);
    expect(response.status, name).toBe(401);
    expect(response.headers.get("www-authenticate"), name).toContain(`resource_metadata="${SITE}/.well-known/oauth-protected-resource/api/mcp"`);
  }
  expect((await post(await sign({ scope: "offline_access" }))).status).toBe(403);
  expect(seen).toEqual([]);

  m.headers = new Headers({ cookie: cookie(ann) });
  expect(await consent.getConnections()).toMatchObject({ url: MCP, apps: [{ name: "Claude", host: "claude.ai", canWrite: true }] });
  // Another person can't disconnect it.
  m.headers = new Headers({ cookie: cookie(bob) });
  expect(await consent.getConnections()).toMatchObject({ apps: [] });
  await consent.disconnect(APP);
  expect((await post(good)).status).toBe(200);
  m.headers = new Headers({ cookie: cookie(ann) });
  expect(await consent.disconnect(APP)).toEqual({ ok: true });
  expect((await post(good)).status).toBe(401);
  const renewed = await site(`${SITE}/auth/oauth2/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: store.tokens!.refresh_token!, client_id: APP, resource: MCP }) });
  expect(renewed.status).toBeGreaterThanOrEqual(400);
  await client.close();
});

test("a token from before a disconnect stays dead after connecting again", async () => {
  const { store } = await connectAs(ann);
  await m.db.exec(`update auth."oauthConsent" set "createdAt"=now()+interval '5 seconds'`);
  expect((await post(store.tokens!.access_token)).status).toBe(401);
});

test("read-only permission offers and allows no changes", async () => {
  const { client } = await connectAs(ann, "library:read offline_access");
  expect((await client.listTools()).tools.map(({ name }) => name)).toEqual(["search_links", "get_link", "list_tags"]);
  const refused = await call(client, "save_link", { url: "https://example.com/a" }).then((result) => result.isError, () => true);
  expect(refused).toBe(true);
  expect((await m.db.query("select 1 from public.items")).rows).toEqual([]);
});

test("tool input is bounded, and saves follow the app's own rules", async () => {
  const { client } = await connectAs(ann);
  const refused = async (name: string, args: Record<string, unknown>) => call(client, name, args).then((result) => result.isError === true, () => true);
  for (const [name, args] of [
    ["search_links", { limit: 51 }], ["search_links", { limit: 0 }], ["search_links", { offset: -1 }], ["search_links", { query: "x".repeat(201) }],
    ["save_link", {}], ["save_link", { url: "https://example.com/" + "x".repeat(2000) }], ["save_link", { url: "https://example.com", tags: Array(11).fill("a") }],
    ["save_link", { url: "https://example.com", note: "x".repeat(5001) }], ["save_link", { url: "https://example.com", visual: "x".repeat(301) }],
    ["get_link", {}], ["get_link", { id: "1" }], ["set_link_tags", { id: "1", tags: [] }], ["set_favorite", { id: ann, favorite: "yes" }], ["delete_dead_links", { ids: [] }], ["delete_dead_links", { ids: Array(51).fill(ann) }],
  ] as const) expect(await refused(name, args), `${name} ${JSON.stringify(args).slice(0, 60)}`).toBe(true);
  expect(m.preview).not.toHaveBeenCalled();
  for (const url of ["javascript:alert(1)", "ftp://example.com/a", "not a link"]) expect((await call(client, "save_link", { url })).content[0].text).toBe("That doesn't look like a web link.");

  // One Add at a time, shared with the app.
  await m.db.query("select public.begin_workspace_operation($1,gen_random_uuid(),'add')", [ann]);
  expect((await call(client, "save_link", { url: "https://example.com/a" })).content[0].text).toMatch(/Another Add is running/);
  await m.db.exec("delete from public.workspace_operations");
  // The same per-minute save limit, and the connector's own.
  await m.db.query(`insert into public.rate_limits(key,window_start,hits) values($1,to_timestamp(floor(extract(epoch from now())/60)*60),121) on conflict(key) do update set hits=121,window_start=excluded.window_start`, [`${ann}:save`]);
  expect((await call(client, "save_link", { url: "https://example.com/a" })).content[0].text).toMatch(/Request limit reached/);
  await m.db.query(`insert into public.rate_limits(key,window_start,hits) values($1,to_timestamp(floor(extract(epoch from now())/60)*60),121) on conflict(key) do update set hits=121,window_start=excluded.window_start`, [`${ann}:mcp`]);
  expect((await call(client, "list_tags")).content[0].text).toMatch(/Request limit reached/);
  expect((await m.db.query("select 1 from public.items")).rows).toEqual([]);
  expect((await site(MCP, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status).toBe(401);
});

test("permission is always asked, can be refused, and never sends anyone to an unregistered address", async () => {
  const { store, transport } = app();
  await expect(new Client({ name: "test", version: "1" }).connect(transport())).rejects.toThrow(UnauthorizedError);
  const url = store.url!;
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");

  // Signed out: kept in a cookie through sign-in, without fetching anything for a stranger.
  m.metadata.mockClear();
  const out = await authorize(new Request(url));
  const wait = new URL(out.headers.get("location")!);
  expect(wait.pathname).toBe("/connect");
  expect((await connect(new Request(wait))).headers.get("location")).toBe(`${SITE}/login?next=/connect`);
  const again = new URL((await connect(new Request(`${SITE}/connect`))).headers.get("location")!);
  expect(again.href).toBe(url.href);
  expect((await connect(new Request(`${SITE}/connect`))).headers.get("location")).toBe(`${SITE}/app`);
  expect(m.metadata).not.toHaveBeenCalled();

  const refused = await answer(await askPermission(again, ann), "cancel");
  expect(refused.origin + refused.pathname).toBe(CALLBACK);
  expect(refused.searchParams.get("error")).toBe("access_denied");
  expect((await m.db.query(`select 1 from auth."oauthConsent"`)).rows).toEqual([]);

  // Asked again after allowing, even when the app tries to skip it.
  await answer(await askPermission(url, ann), "allow");
  const silent = new URL(url); silent.searchParams.set("prompt", "none");
  expect((await askPermission(silent, ann)).pathname).toBe("/connect/allow");
  expect((await askPermission(silent, ann)).searchParams.has("sig")).toBe(true);

  for (const [key, value] of [["redirect_uri", "https://evil.test/callback"], ["client_id", "https://127.0.0.1/app"], ["client_id", "made-up"]] as const) {
    const changed = new URL(url); changed.searchParams.set(key, value);
    const page = await askPermission(changed, ann);
    expect(page.origin + page.pathname, value).toBe(`${SITE}/connect/allow`);
    expect(page.searchParams.has("sig"), value).toBe(false);
  }
  const plain = new URL(url); plain.searchParams.delete("code_challenge"); plain.searchParams.delete("code_challenge_method");
  expect((await askPermission(plain, ann)).searchParams.get("error")).toBe("invalid_request");
  // A changed request no longer matches its signature.
  const page = await askPermission(url, ann); page.searchParams.set("scope", "library:read library:write offline_access openid");
  expect((await answer(page, "allow")).pathname).toBe("/connect/allow");
});

test("discovery offers renewals and app documents but no open registration", async () => {
  const server = await (await site(`${SITE}/.well-known/oauth-authorization-server/auth`)).json();
  expect(server).toMatchObject({ issuer: `${SITE}/auth`, code_challenge_methods_supported: ["S256"], client_id_metadata_document_supported: true, scopes_supported: expect.arrayContaining(["offline_access"]) });
  expect(server).not.toHaveProperty("registration_endpoint");
  expect(await (await site(`${SITE}/.well-known/oauth-protected-resource/api/mcp`)).json()).toMatchObject({ resource: MCP, authorization_servers: [`${SITE}/auth`] });
});

test("only the listed sign-in and connector addresses are public", () => {
  const routes = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((one) => one.isDirectory() ? routes(`${dir}/${one.name}`) : one.name === "route.ts" ? [dir] : []);
  expect([...routes("app/auth"), ...routes("app/.well-known")].sort()).toEqual([
    "app/.well-known/oauth-authorization-server/auth", "app/.well-known/oauth-protected-resource", "app/.well-known/oauth-protected-resource/api/mcp",
    "app/auth/callback/[provider]", "app/auth/google", "app/auth/jwks", "app/auth/oauth2/authorize", "app/auth/oauth2/revoke", "app/auth/oauth2/token",
  ]);
});

test("the API roles can't read or write the connector's tables", async () => {
  const { rows } = await m.db.query(`select c.relname,r.rolname from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join (values('anon'),('authenticated'),('service_role')) r(rolname)
    where n.nspname='auth' and c.relkind='r' and (has_table_privilege(r.rolname,c.oid,'select,insert,update,delete') or not c.relrowsecurity)`);
  expect(rows).toEqual([]);
  const privileges = await m.db.query<{ direct: boolean }>("select has_function_privilege('authenticated','public.consume_limit(uuid,text)','execute') as direct");
  expect(privileges.rows).toEqual([{ direct: false }]);
});
