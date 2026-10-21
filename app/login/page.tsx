import { AuthPage } from "./auth-page";

export const metadata = { title: "Sign in · Pandora" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <AuthPage title="Sign in" mode="signin" searchParams={searchParams} />;
}
