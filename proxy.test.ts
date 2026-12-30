import {beforeEach,expect,test,vi} from "vitest";
import {NextRequest} from "next/server";
const m=vi.hoisted(()=>({claims:vi.fn(),profile:vi.fn()}));
vi.mock("@/lib/auth",()=>({readClaims:m.claims}));
vi.mock("@/lib/db",()=>({userDb:()=>({from:()=>({select:()=>({eq:()=>({maybeSingle:m.profile})})})})}));
import {proxy} from "./proxy";
beforeEach(()=>{m.claims.mockResolvedValue({data:{claims:{sub:"owner"}},cookies:["pandora.session_data=fresh; Path=/"]});m.profile.mockResolvedValue({data:{onboarded_at:"2026-10-24"}});});
test("completed sessions enter the graph; unfinished users can choose an account",async()=>{
 for(const path of ["/login","/signup"])expect((await proxy(new NextRequest(`https://pandora.test${path}`))).headers.get("location")).toBe("https://pandora.test/app");
 m.profile.mockResolvedValue({data:{onboarded_at:null}});
 for(const path of ["/","/login?next=%2Fapp","/signup?next=%2Fapp"]){const response=await proxy(new NextRequest(`https://pandora.test${path}`));expect(response.headers.get("location")).toBeNull();expect(response.headers.get("x-middleware-next")).toBe("1");}
});
test("refreshed session cookies survive both pages and redirects",async()=>{
 for(const path of ["/app","/login"])expect((await proxy(new NextRequest(`https://pandora.test${path}`))).headers.get("set-cookie")).toContain("pandora.session_data=fresh");
});
test("signed-out visitors retain the public page and private-route sign-in protection",async()=>{
 m.claims.mockResolvedValue({data:null,cookies:[]});
 expect((await proxy(new NextRequest("https://pandora.test/"))).headers.get("location")).toBeNull();
 for(const path of ["/app?add=https%3A%2F%2Fexample.com","/app/welcome"]){const destination=new URL((await proxy(new NextRequest(`https://pandora.test${path}`))).headers.get("location")!);expect(destination.pathname).toBe("/login");expect(destination.searchParams.get("next")).toBe(path);}
});

test("the fixed landing demo does not read the visitor account or profile",async()=>{
 m.claims.mockClear();m.profile.mockClear();
 const response=await proxy(new NextRequest("https://pandora.test/",{headers:{cookie:"pandora.session_token=existing-session"}}));
 expect(response.headers.get("location")).toBeNull();
 expect(response.headers.get("x-middleware-next")).toBe("1");
 expect(m.claims).not.toHaveBeenCalled();expect(m.profile).not.toHaveBeenCalled();
});
