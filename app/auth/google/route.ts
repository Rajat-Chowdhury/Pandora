import { auth } from "@/lib/auth";

// The address registered with Google (D-287), handled as Better Auth's own Google callback.
export const GET = (request: Request) =>
  auth.handler(new Request(new URL(`/auth/callback/google${new URL(request.url).search}`, request.url), { headers: request.headers }));
