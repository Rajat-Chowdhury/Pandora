import { notFound } from "next/navigation";
import Link from "next/link";
import { LoginForm } from "@/app/login/login-form";
import "@/app/login/auth.css";

// Keep the paused email flow reviewable without exposing it on public auth screens.
export default async function AuthPreview({ searchParams }: { searchParams: Promise<{ mode?: string; oauth?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { mode, oauth } = await searchParams;
  const selectedMode = mode === "signup" || mode === "reset" || mode === "new-password" ? mode : "signin";
  return <main className="auth-page"><div className="auth-content"><Link href="/" aria-label="Pandora home" className="auth-brand mb-6"><span aria-hidden className="brand-icon block size-12" /></Link><LoginForm emailPassword={oauth !== "1"} mode={selectedMode} /></div></main>;
}
