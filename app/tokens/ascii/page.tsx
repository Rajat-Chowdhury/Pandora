import { notFound } from "next/navigation";
import { ReferenceCard } from "@/components/reference-card";

export const metadata = { title: "ASCII loading review · Pandora" };

export default function AsciiLoadingReview() {
  if (process.env.NODE_ENV !== "development") notFound();
  const examples = [
    { title: "Blue background, white ASCII", colours: "1450f0-ffffff", id: "00000000-0000-0000-0000-000000000001" },
    { title: "White background, purple ASCII", colours: "ffffff-7048a0", id: "00000000-0000-0000-0000-000000000002" },
    { title: "Image unavailable", colours: "1c1c1c-f7f4ed", id: "00000000-0000-0000-0000-000000000003" },
  ];
  return <main className="mx-auto max-w-5xl px-6 py-12">
    <h1 className="mb-3 text-2xl font-medium">ASCII loading review</h1>
    <p className="mb-8 text-sm text-muted-foreground">Real preview cards with your approved ASCII crops. Test images stay unavailable here; the automated check releases an image to verify replacement.</p>
    <div className="grid gap-6 sm:grid-cols-3">
      {examples.map(example => <ReferenceCard key={example.id} roots={new Map()} item={{
        id: example.id, title: example.title, host: "Preview", url: "https://example.com", tags: [],
        thumb: `00000000-0000-0000-0000-000000000000/${example.id}-${example.colours}.webp`,
      }} />)}
    </div>
  </main>;
}
