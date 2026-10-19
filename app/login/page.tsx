import Link from "next/link";
import { AuthPage } from "./auth-page";

export const metadata = { title: "Sign in · Pandora" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <AuthPage title="Sign in" mode="signin" searchParams={searchParams}
    footer={<>New to Pandora? <Link href="/signup" className="text-foreground underline underline-offset-4">Create an account</Link></>} />;
}
