import { AuthPage } from "../../login/auth-page";

export const metadata = { title: "New password · Pandora" };

// Reached signed in (the proxy checks), from the reset code or the reset link (/auth/callback?next=/reset/new).
export default function NewPasswordPage({ searchParams }: PageProps<"/reset/new">) {
  return <AuthPage title="Choose a new password" mode="new-password" searchParams={searchParams} />;
}
