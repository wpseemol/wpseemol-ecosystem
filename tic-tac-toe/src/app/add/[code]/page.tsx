import type { Metadata } from "next";
import Link from "next/link";
import { InlineAd } from "@/components/InlineAd";
import { UserAvatar } from "@/components/UserAvatar";
import { loadFriendLinkOwner } from "@/lib/friend-link";
import type { GamePlayer } from "@/lib/ttt";
import { AddFriendAction } from "./AddFriendAction";

type Props = { params: Promise<{ code: string }> };

function playerName(p: GamePlayer) {
  return p.name?.trim() || (p.username ? `@${p.username}` : "A player");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const from = await loadFriendLinkOwner(code);
  const title = from ? `${playerName(from)} invited you to play Tic-Tac-Toe` : "Invite link not found";
  const description = from
    ? `Tap to add ${playerName(from)} as a friend and play tic-tac-toe online together — free, no download.`
    : "This invite link is old or was replaced. Ask your friend for a new one.";
  return {
    title,
    description,
    robots: { index: false, follow: true },
    openGraph: { type: "website", title, description, url: `/add/${code}` },
    twitter: { card: "summary", title, description },
  };
}

export default async function AddFriendPage({ params }: Props) {
  const { code } = await params;
  const from = await loadFriendLinkOwner(code);

  return (
    <div className="shell py-10 sm:py-16">
      <div className="mx-auto max-w-md">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-elev p-6 text-center sm:p-8">
          <div className="pointer-events-none absolute -top-20 left-1/2 size-56 -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl" aria-hidden />
          {from ? (
            <div className="relative">
              <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">Friend invite</p>
              <div className="mx-auto mt-5 w-fit rounded-full p-1 ring-2 ring-brand-500/50">
                <UserAvatar src={from.imageUrl || from.image || from.googleImageUrl} name={playerName(from)} size={88} />
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold sm:text-3xl">
                {playerName(from)} wants to play Tic-Tac-Toe with you
              </h1>
              <p className="mt-2 text-sm text-body">
                Add them as a friend, then challenge each other online — free, right in your browser.
              </p>
              <AddFriendAction code={code} fromId={from.id} fromName={playerName(from)} />
            </div>
          ) : (
            <div className="relative">
              <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">Friend invite</p>
              <h1 className="mt-3 font-display text-2xl font-bold">This invite link doesn&apos;t work</h1>
              <p className="mt-2 text-sm text-body">
                It may be old or your friend made a new one. Ask them to send it again.
              </p>
              <Link
                href="/"
                className="mt-6 inline-flex h-11 items-center rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-body hover:border-brand-500/60"
              >
                Play Tic-Tac-Toe
              </Link>
            </div>
          )}
        </section>
        <InlineAd className="mt-6" />
      </div>
    </div>
  );
}
