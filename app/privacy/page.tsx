import Link from "next/link";
import { AnalyticsOptOut } from "@/components/analytics-opt-out";

export const metadata = { title: "Privacy · Pandora", description: "What Pandora stores, why, and who else sees it." };

const SECTIONS: [string, React.ReactNode][] = [
  ["What we store", <>Your email, and your name and picture if you add them. The links you save, their titles, thumbnails and tags. Your onboarding interests, feedback you send, and a daily count of Pandora AI uses. If you add your own AI key, it&apos;s stored encrypted.</>],
  ["Why", <>To run Pandora: sign you in, show your graph, and tag and search your links. We also measure page visits and use of saving, search and bulk adding to improve Pandora. No ads, and nothing is sold.</>],
  ["App suggestions", <>To keep install and sharing suggestions occasional, we store account visit counts and suggestion dates. Installation and snooze preferences stay in your browser. These preferences contain no saved content and are not sent to analytics.</>],
  ["Analytics", <>PostHog processes page paths, browser/device information, a random browser identifier, and counts of saves, submitted searches and bulk additions. To diagnose failures, we also send error types and application code locations, with error messages redacted. We exclude console and network details, URL queries and fragments, saved links, titles, tags, notes, search text, account details and AI keys. Localhost traffic is excluded. We do not record sessions or automatically capture clicks or inputs. Your IP address is used to connect to PostHog but is replaced in analytics events. We respect Do Not Track and Global Privacy Control. You can also turn analytics off below.</>],
  ["Signing in with Google", <>If you choose Google, Pandora receives only your Google account&apos;s name, email address and profile picture (the &ldquo;openid email profile&rdquo; permissions). We use them only to create your account, sign you in and show your name and picture inside Pandora. We don&apos;t read your Gmail, Drive, contacts or anything else in your Google account, we don&apos;t share this data with anyone, and we never use it for ads or to train AI. It stays until you delete your account; you can also remove Pandora&apos;s access any time at myaccount.google.com/connections.</>],
  ["Who else handles it", <>Neon stores your account and data, in Singapore. Vercel hosts the app. Google, if you sign in with Google. When Pandora reads a link, it fetches that page&apos;s public title and image.</>],
  ["AI", <>Pandora AI sends the text of what you tag or search (titles, links, page descriptions and sometimes a screenshot) to free AI providers: Google Gemini, Groq, GitHub Models and OpenRouter. <strong className="text-ink">Free providers may keep these prompts and use them to train their models.</strong> Don&apos;t save anything private you wouldn&apos;t want an AI to read. If you add your own key, requests go to that provider under your account&apos;s terms instead.</>],
  ["Apps you connect", <>If you connect an AI app such as Claude, it can read your saved links, notes and tags, and save or change them, or delete dead ones, if you allow it. What it reads is then handled under that app&apos;s own terms. Pandora doesn&apos;t give it your email or AI keys. Disconnect it any time in Settings.</>],
  ["Who can see your graph", <>Only you, and any app you connect. Every table is locked to your account. Thumbnails are images of public pages; anyone who has a thumbnail&apos;s exact address can open it.</>],
  ["How long we keep it", <>Your data stays while your account exists. When you delete your account, your links, tags, thumbnails, profile and stored AI keys are removed within 30 days.</>],
  ["Your choices", <>Export your graph any time from the profile menu. To delete your account and everything in it, send a request through Feedback in the app and we&apos;ll remove it.</>],
  ["Contact", <>Questions about your data: use Feedback in the app.</>],
];

export default function PrivacyPage() {
  return <main className="mx-auto max-w-2xl px-6 py-16 text-ink-muted">
    <Link href="/" className="inline-flex items-center gap-2 rounded-full font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><span aria-hidden className="brand-icon size-6" />Pandora</Link>
    <h1 className="mt-10 text-3xl font-semibold text-ink">Privacy</h1>
    <p className="mt-2 text-sm">Last updated 30 December 2026</p>
    {SECTIONS.map(([title, body]) => <section key={title} className="mt-8">
      <h2 className="text-lg font-medium text-ink">{title}</h2>
      <p className="mt-2 leading-relaxed">{body}</p>
      {title === "Analytics" && <AnalyticsOptOut />}
    </section>)}
  </main>;
}
