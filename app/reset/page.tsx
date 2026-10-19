import Link from "next/link";
import { AuthPage } from "../login/auth-page";

export const metadata = { title: "Reset password · Pandora" };

export default function ResetPage({ searchParams }: PageProps<"/reset">) {
  return <AuthPage title="Reset your password" intro="We'll email you a code to set a new one." mode="reset" searchParams={searchParams}
    footer={<>Remembered it? <Link href="/login" className="text-foreground underline underline-offset-4">Sign in</Link></>} />;
}
