import { AuthPage } from "../login/auth-page";

export const metadata = { title: "Create an account · Pandora" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return <AuthPage title="Create your account" intro="Free. We'll email you a code to confirm it's you." mode="signup" searchParams={searchParams} />;
}
