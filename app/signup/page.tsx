import { AuthPage } from "../login/auth-page";

export const metadata = { title: "Create an account · Pandora" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return <AuthPage title="Create your account" intro="Choose an account to get started. It's free." mode="signup" searchParams={searchParams} />;
}
