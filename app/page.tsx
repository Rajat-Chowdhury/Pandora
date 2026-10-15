import Link from "next/link";
import { WaitlistForm } from "./waitlist-form";

// Landing shell. The mesh gradient and ASCII hero come in Phase 5 (D-24).
export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex h-14 items-center justify-between px-4 sm:px-8">
        <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.04em]"><span aria-hidden="true" className="brand-icon block size-5" />DesignKit</span>
        <Link href="/login" className="text-sm underline-offset-4 hover:underline">
          Sign in
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-24 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-muted-foreground">Invite-only · early access</p>
        <h1 className="max-w-2xl text-5xl leading-[1.05] sm:text-6xl">
          Save it in a second. <em>Find it again.</em>
        </h1>
        <p className="max-w-md text-base text-foreground/82">
          A graph of every component library, motion study and style you come across, tagged and linked so it&apos;s
          never lost in your bookmarks again.
        </p>
        <WaitlistForm />
      </main>
    </div>
  );
}
