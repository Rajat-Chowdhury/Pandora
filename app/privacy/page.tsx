import Link from "next/link";

export const metadata = { title: "Privacy · Pandora", description: "What Pandora stores, why, and who else sees it." };

const SECTIONS: [string, React.ReactNode][] = [
  ["What we store", <>Your email, and your name and picture if you add them. The links you save, their titles, thumbnails and tags. Your onboarding interests, feedback you send, and a daily count of Pandora AI uses. If you add your own AI key, it&apos;s stored encrypted.</>],
  ["Why", <>Only to run Pandora: sign you in, show your graph, and tag and search your links. No ads, no tracking scripts, and nothing is sold.</>],
  ["Who else handles it", <>Supabase stores your account and data. Vercel hosts the app. Google, if you sign in with Google. When Pandora reads a link, it fetches that page&apos;s public title and image.</>],
  ["AI", <>Pandora AI sends the text of what you tag or search (titles, links, page descriptions and sometimes a screenshot) to free AI providers such as Google Gemini, Groq, Cerebras, Mistral, GitHub Models and OpenRouter. <strong className="text-foreground">Free providers may keep these prompts and use them to train their models.</strong> Don&apos;t save anything private you wouldn&apos;t want an AI to read. If you add your own key, requests go to that provider under your account&apos;s terms instead.</>],
  ["Who can see your graph", <>Only you. Every table is locked to your account. Thumbnails are images of public pages; anyone who has a thumbnail&apos;s exact address can open it.</>],
  ["Your choices", <>Export your graph any time from the profile menu. To delete your account and everything in it, send a request through Feedback in the app and we&apos;ll remove it.</>],
];

export default function PrivacyPage() {
  return <main className="mx-auto max-w-2xl px-6 py-16 text-muted-foreground">
    <Link href="/" className="inline-flex items-center gap-2 rounded-full font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span aria-hidden className="brand-icon size-6" />Pandora</Link>
    <h1 className="mt-10 text-3xl font-semibold text-foreground">Privacy</h1>
    <p className="mt-2 text-sm">Last updated 21 October 2026</p>
    {SECTIONS.map(([title, body]) => <section key={title} className="mt-8">
      <h2 className="text-lg font-medium text-foreground">{title}</h2>
      <p className="mt-2 leading-relaxed">{body}</p>
    </section>)}
  </main>;
}
