import { auth } from "@/lib/auth";

// GitHub and Dribbble return here; Better Auth checks the one-time state and starts the session (D-438).
export const GET = (request: Request) => auth.handler(request);
