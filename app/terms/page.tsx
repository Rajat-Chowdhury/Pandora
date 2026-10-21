import Link from "next/link";

export const metadata = { title: "Terms · Pandora", description: "The rules for using Pandora, in plain words." };

const SECTIONS: [string, React.ReactNode][] = [
  ["Using Pandora", <>Pandora is a free tool for saving design inspiration and finding it again. By creating an account or using it, you agree to these terms. If you don&apos;t agree, please don&apos;t use it.</>],
  ["Your account", <>Keep your sign-in details to yourself; you&apos;re responsible for what happens in your account. One person per account. You need to be old enough to agree to these terms where you live.</>],
  ["Your content", <>The links, notes and tags you save stay yours. You let Pandora store and process them only to run the service for you, as the <Link href="/privacy" className="text-foreground underline underline-offset-4">privacy policy</Link> explains. The sites you save belong to their owners; Pandora only keeps a link, its public title and a thumbnail.</>],
  ["Fair use", <>Don&apos;t use Pandora to break the law, save or spread harmful content, attack or overload the service, get around its limits (including the daily Pandora AI allowance), or reach other people&apos;s data. Automated bulk use beyond normal saving isn&apos;t allowed.</>],
  ["AI", <>AI tags and search results can be wrong, so check what matters. Pandora AI is free with a daily limit and may be slow or unavailable at times; you can always tag and search by hand. If you add your own AI key, your use of it also falls under that provider&apos;s terms and billing.</>],
  ["Availability and changes", <>Pandora is provided as is, free of charge, without guarantees. Features, limits and these terms may change, and the service may pause or end. For big changes we&apos;ll try to let you know in the app first, and you can export your graph any time from the profile menu.</>],
  ["Liability", <>As far as the law allows, Pandora isn&apos;t liable for lost data, lost profit or indirect damage from using it. Keep your own export of anything you can&apos;t afford to lose.</>],
  ["Ending", <>You can stop using Pandora and ask for your account to be deleted any time through Feedback in the app. We may suspend accounts that break these terms.</>],
  ["Questions", <>Send them through Feedback in the app.</>],
];

export default function TermsPage() {
  return <main className="mx-auto max-w-2xl px-6 py-16 text-muted-foreground">
    <Link href="/" className="inline-flex items-center gap-2 rounded-full font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span aria-hidden className="brand-icon size-6" />Pandora</Link>
    <h1 className="mt-10 text-3xl font-semibold text-foreground">Terms of use</h1>
    <p className="mt-2 text-sm">Last updated 21 October 2026</p>
    {SECTIONS.map(([title, body]) => <section key={title} className="mt-8">
      <h2 className="text-lg font-medium text-foreground">{title}</h2>
      <p className="mt-2 leading-relaxed">{body}</p>
    </section>)}
  </main>;
}
