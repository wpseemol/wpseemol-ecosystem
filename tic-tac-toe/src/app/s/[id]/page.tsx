import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InlineAd } from "@/components/InlineAd";
import { RecordCard } from "@/components/record/RecordCard";
import { ResultCard } from "@/components/record/ResultCard";
import { loadShare, ownerName, resultSentence, type Share } from "@/lib/record";

type Props = { params: Promise<{ id: string }> };

function describe(share: Share): { title: string; description: string } {
  const name = ownerName(share.data.owner);
  if (share.kind === "game") {
    return {
      title: resultSentence(name, share.data.game),
      description: `${name}'s tic-tac-toe result — final board, moves and career record. Play free vs AI or friends.`,
    };
  }
  const o = share.data.record.overall;
  return {
    title: `${name}'s tic-tac-toe record: ${o.wins} wins, ${o.draws} draws, ${o.losses} losses`,
    description: `${o.played} games, ${o.winRate}% win rate. Can you beat it? Play tic-tac-toe free vs AI or friends.`,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const share = await loadShare(id, { preview: true });
  if (!share) return { title: "Card not found", robots: { index: false, follow: false } };
  const { title, description } = describe(share);
  return {
    title,
    description,
    alternates: { canonical: `/s/${id}` },
    robots: { index: false, follow: true },
    openGraph: { type: "article", title, description, url: `/s/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SharePage({ params }: Props) {
  const { id } = await params;
  const share = await loadShare(id);
  if (!share) notFound();
  const { title } = describe(share);

  return (
    <div className="shell py-6 sm:py-10">
      <div className="mx-auto grid max-w-2xl gap-6">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
            Shared {share.kind === "game" ? "result" : "record"} · {share.views} {share.views === 1 ? "view" : "views"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        </div>

        {share.kind === "game" ? (
          <ResultCard data={share.data} />
        ) : (
          <RecordCard record={share.data.record} owner={share.data.owner} />
        )}

        <div className="rounded-3xl border border-brand-400/40 bg-brand-500/10 p-5">
          <p className="font-display text-xl font-bold">Think you can do better?</p>
          <p className="mt-1 text-sm text-body">
            Play tic-tac-toe (noughts and crosses) free — easy, medium or the unbeatable hard AI, or challenge a friend online.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/play/ai" className="inline-flex h-11 items-center rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white hover:bg-brand-600">
              Play vs AI
            </Link>
            <Link href="/play/online" className="inline-flex h-11 items-center rounded-xl border border-line bg-elev px-5 text-sm font-semibold text-body hover:border-brand-500/60">
              Challenge a friend
            </Link>
          </div>
        </div>

        <InlineAd pool={["responsive", "banner"]} />
      </div>
    </div>
  );
}
