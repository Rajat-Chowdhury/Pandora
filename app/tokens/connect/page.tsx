import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Consent } from "@/app/connect/allow/consent";

export const metadata = { title: "Connect an app review · Pandora" };

/** The consent screen with sample data; the real one needs a signed request and a session. */
type Props = { searchParams: Promise<{ case?: string }> };
export default function ConnectPreview({ searchParams }: Props) {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Suspense><Sample searchParams={searchParams} /></Suspense>;
}

async function Sample({ searchParams }: Props) {
  const { case: sample } = await searchParams;
  async function done() { "use server"; }
  return sample === "long"
    ? <Consent app={{ name: "A".repeat(60), host: "a-very-long-subdomain-name-for-an-assistant.example-company.com" }} canWrite={false} email="someone.with.a.long.address@example-company.com" returnHost={null} action={done} query="" />
    : <Consent app={{ name: "Claude", host: "claude.ai" }} canWrite email="designer@example.com" returnHost="claude.ai" action={done} query="" />;
}
