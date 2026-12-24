"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import { PrivacyForm } from "@/components/account/PrivacyForm";
import { FlairButton } from "@/components/FlairButton";
import { InlineAd } from "@/components/InlineAd";
import ImageSaveForWebModal, {
  type ImageUploadContext,
  type SavedImageMeta,
} from "@/components/ImageSaveForWebModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserAvatar } from "@/components/UserAvatar";
import {
  fetchArena,
  fetchSudokuProfile,
  saveWinnerAd,
  type ArenaPayload,
  type SudokuProfilePayload,
} from "@/lib/api-client";
import {
  avatarSrc,
  displayName,
  updateProfile,
  uploadAvatar,
} from "@/lib/auth";
import {
  PROFILE_SOURCE,
  splitFullName,
  validateNamePart,
  validateProfileSourceFile,
  validateProfileUploadFile,
  validateUsername,
} from "@/lib/validate-profile";

type Tab =
  | "overview"
  | "record"
  | "winner-ad"
  | "profile"
  | "privacy"
  | "photo"
  | "security";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "record", label: "Sudoku Record" },
  { id: "winner-ad", label: "Winner Ad" },
  { id: "profile", label: "Profile" },
  { id: "privacy", label: "Privacy & contact" },
  { id: "photo", label: "Photo" },
  { id: "security", label: "Security" },
];

const TAB_IDS = new Set<string>(TABS.map((t) => t.id));

const AD_DESIGNS = [
  { id: "signal", label: "Signal Wave" },
  { id: "bold", label: "Bold Spotlight" },
  { id: "night", label: "Night Studio" },
  { id: "launch", label: "Product Launch" },
] as const;

function parseTabParam(raw: string | null): Tab | null {
  if (!raw || !TAB_IDS.has(raw)) return null;
  return raw as Tab;
}

function checkCleanText(
  value: string,
  label: string,
  min: number,
  max: number,
): string | null {
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length < min) return `${label} must be at least ${min} characters.`;
  if (cleaned.length > max) return `${label} must be ${max} characters or fewer.`;
  if (/[<>]/.test(cleaned)) return `${label} cannot contain < or >.`;
  return null;
}

function checkHttpsUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Destination URL is required.";
  if (trimmed.length > 500) return "URL must be 500 characters or fewer.";
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:" && u.protocol !== "http:") {
      return "URL must start with https:// or http://.";
    }
    return null;
  } catch {
    return "Enter a valid https:// link.";
  }
}

function AccountInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab: Tab = parseTabParam(searchParams.get("tab")) ?? "overview";
  const { user, loading, logout, setUser, refresh } = useAuth();
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [skipMiddleName, setSkipMiddleName] = useState(true);
  const [lastName, setLastName] = useState("");
  const [firstNameError, setFirstNameError] = useState<string | null>(null);
  const [middleNameError, setMiddleNameError] = useState<string | null>(null);
  const [lastNameError, setLastNameError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<"ok" | "err">("ok");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [syncedUserKey, setSyncedUserKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [arena, setArena] = useState<ArenaPayload | null>(null);
  const [sudokuProfile, setSudokuProfile] =
    useState<SudokuProfilePayload | null>(null);

  const [adHeadline, setAdHeadline] = useState("");
  const [adBody, setAdBody] = useState("");
  const [adCta, setAdCta] = useState("Visit site");
  const [adUrl, setAdUrl] = useState("");
  const [adDesign, setAdDesign] = useState<string>("signal");
  const [adErrors, setAdErrors] = useState<Record<string, string | null>>({});
  const [savingAd, setSavingAd] = useState(false);

  if (user) {
    const key = `${user.id}:${user.username ?? ""}:${user.firstName ?? ""}:${user.middleName ?? ""}:${user.lastName ?? ""}:${user.name ?? ""}`;
    if (syncedUserKey !== key) {
      setSyncedUserKey(key);
      setUsername(user.username || "");
      if (user.firstName || user.lastName) {
        setFirstName(user.firstName || "");
        setMiddleName(user.middleName || "");
        setLastName(user.lastName || "");
        setSkipMiddleName(!user.middleName);
      } else {
        const split = splitFullName(user.name);
        setFirstName(split.firstName);
        setMiddleName(split.middleName);
        setLastName(split.lastName);
        setSkipMiddleName(!split.middleName);
      }
      setFirstNameError(null);
      setMiddleNameError(null);
      setLastNameError(null);
    }
  }

  useEffect(() => {
    if (loading) return;
    if (!user) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void Promise.all([
      fetchArena().catch(() => null),
      fetchSudokuProfile(user.id).catch(() => null),
    ]).then(([a, p]) => {
      if (cancelled) return;
      if (a) {
        setArena(a);
        const existingAd = a.eligibleWinnerAward?.winnerAd;
        if (existingAd) {
          setAdHeadline(existingAd.headline);
          setAdBody(existingAd.body);
          setAdCta(existingAd.cta);
          setAdUrl(existingAd.url);
          setAdDesign(existingAd.design);
        }
      }
      if (p) setSudokuProfile(p);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading || !user) {
    return (
      <section className="shell py-24 text-center text-muted">
        {loading ? "Loading dashboard…" : "Redirecting to login…"}
      </section>
    );
  }

  const isAdmin = user.role === "admin";
  const photo = avatarSrc(user);
  const eligibleAward = arena?.eligibleWinnerAward ?? null;

  const showStatus = (msg: string | null, tone: "ok" | "err" = "ok") => {
    setStatus(msg);
    setStatusTone(tone);
  };

  const goTab = (next: Tab) => {
    setStatus(null);
    router.replace(next === "overview" ? "/account" : `/account?tab=${next}`, {
      scroll: false,
    });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const checked = validateUsername(username);
    const first = validateNamePart(firstName, "First name", { required: true });
    const middle = skipMiddleName
      ? { ok: true as const, value: null as string | null, error: undefined }
      : validateNamePart(middleName, "Middle name", { required: false });
    const last = validateNamePart(lastName, "Last name", { required: true });
    setUsernameError(checked.ok ? null : checked.error || null);
    setFirstNameError(first.ok ? null : first.error || null);
    setMiddleNameError(middle.ok ? null : middle.error || null);
    setLastNameError(last.ok ? null : last.error || null);
    if (!checked.ok || !first.ok || !middle.ok || !last.ok) return;
    setSaving(true);
    try {
      const next = await updateProfile({
        username: checked.value,
        firstName: first.value!,
        middleName: skipMiddleName ? null : middle.value,
        lastName: last.value!,
      });
      setUser(next);
      showStatus("Profile saved across wpseemol apps.", "ok");
      await refresh();
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Could not save.", "err");
    } finally {
      setSaving(false);
    }
  };

  const onPickImage = (file: File | null) => {
    if (!file) return;
    setStatus(null);
    const err = validateProfileSourceFile(file);
    if (err) {
      showStatus(err, "err");
      return;
    }
    setPendingFile(file);
  };

  const onConfirmOptimized = async (
    file: File,
    _meta: SavedImageMeta,
    { onProgress }: ImageUploadContext,
  ) => {
    const err = validateProfileUploadFile(file);
    if (err) {
      showStatus(err, "err");
      throw new Error(err);
    }
    setUploading(true);
    setStatus(null);
    try {
      const { user: next } = await uploadAvatar(file, onProgress);
      setUser(next);
      setPendingFile(null);
      showStatus("Photo updated.", "ok");
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed.";
      showStatus(message, "err");
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setUploading(false);
    }
  };

  const onResetToGmailPhoto = async () => {
    setUploading(true);
    setStatus(null);
    try {
      const next = await updateProfile({ imageUrl: null });
      setUser(next);
      showStatus("Switched back to your Gmail photo.", "ok");
      await refresh();
    } catch (err) {
      showStatus(
        err instanceof Error ? err.message : "Could not reset photo.",
        "err",
      );
    } finally {
      setUploading(false);
    }
  };

  const onSubmitWinnerAd = async (e: FormEvent) => {
    e.preventDefault();
    if (!eligibleAward) return;
    setStatus(null);

    const hErr = checkCleanText(adHeadline, "Headline", 4, 100);
    const bErr = checkCleanText(adBody, "Description", 8, 220);
    const cErr = adCta.trim()
      ? checkCleanText(adCta, "Button label", 2, 32)
      : null;
    const uErr = checkHttpsUrl(adUrl);

    setAdErrors({
      headline: hErr,
      body: bErr,
      cta: cErr,
      url: uErr,
    });
    if (hErr || bErr || cErr || uErr) return;

    setSavingAd(true);
    try {
      await saveWinnerAd({
        awardId: eligibleAward.id,
        headline: adHeadline.trim().replace(/\s+/g, " "),
        body: adBody.trim().replace(/\s+/g, " "),
        cta: adCta.trim().replace(/\s+/g, " ") || "Visit site",
        url: adUrl.trim(),
        design: adDesign,
      });
      showStatus(
        "Your 30-day Winner Ad is now live across Locate, Tic-Tac-Toe, and Social!",
        "ok",
      );
      const updated = await fetchArena().catch(() => null);
      if (updated) setArena(updated);
    } catch (err) {
      showStatus(
        err instanceof Error ? err.message : "Could not publish Winner Ad.",
        "err",
      );
    } finally {
      setSavingAd(false);
    }
  };

  return (
    <section className="shell pt-8 pb-16 sm:pt-10 sm:pb-24">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0">
          <p className="font-mono text-2xs tracking-[0.2em] text-muted uppercase">
            /account · sudoku &amp; wpseemol id
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Hello, {displayName(user)}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Shared profile, Sudoku Championship record, and Winner Ad slot.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <UserAvatar
            src={photo}
            name={user.name || displayName(user)}
            size={44}
            className="border border-line"
          />
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[13.5rem_1fr]">
        <nav
          aria-label="Account sections"
          className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible"
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goTab(item.id)}
              className={`shrink-0 rounded-xl border border-line px-3.5 py-2.5 text-left text-sm transition-colors ${
                tab === item.id
                  ? "border-brand-500 bg-brand-500/10 font-medium text-body"
                  : "bg-elev text-muted hover:text-body"
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void logout()}
            className="shrink-0 rounded-xl border border-line bg-elev px-3.5 py-2.5 text-left text-sm text-muted hover:text-danger lg:mt-auto"
          >
            Log out everywhere
          </button>
        </nav>

        <div className="min-w-0 space-y-6">
          {status ? (
            <p
              className={
                statusTone === "err"
                  ? "rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
                  : "rounded-xl border border-brand-500/30 bg-brand-500/5 px-4 py-3 text-sm"
              }
              role={statusTone === "err" ? "alert" : "status"}
            >
              {status}
            </p>
          ) : null}

          {tab === "overview" ? (
            <>
              <div
                className={`grid gap-4 ${
                  isAdmin ? "sm:grid-cols-4" : "sm:grid-cols-3"
                }`}
              >
                {isAdmin ? (
                  <div className="rounded-2xl border border-line bg-elev p-4">
                    <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                      Role
                    </p>
                    <p className="mt-2 font-display text-xl font-semibold capitalize">
                      {user.role}
                    </p>
                  </div>
                ) : null}
                <div className="rounded-2xl border border-line bg-elev p-4">
                  <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                    Monthly Rank
                  </p>
                  <p className="mt-2 font-display text-xl font-semibold">
                    {arena?.myStanding?.monthRank
                      ? `#${arena.myStanding.monthRank} · ${arena.myStanding.monthPoints} pts`
                      : "Unranked"}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-elev p-4">
                  <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                    Yearly Rank
                  </p>
                  <p className="mt-2 font-display text-xl font-semibold">
                    {arena?.myStanding?.yearRank
                      ? `#${arena.myStanding.yearRank} · ${arena.myStanding.yearPoints} pts`
                      : "Unranked"}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-elev p-4">
                  <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                    Username
                  </p>
                  <p className="mt-2 truncate font-display text-xl font-semibold">
                    {user.username ? `@${user.username}` : "Not set"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-elev p-5">
                <UserAvatar
                  src={photo}
                  name={user.name || displayName(user)}
                  size={72}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-semibold">
                    {displayName(user)}
                  </p>
                  <p className="truncate text-sm text-muted">{user.email}</p>
                  <p className="mt-1 text-xs text-muted">
                    Shared across wpseemol, Locate, Tic-Tac-Toe &amp; Sudoku
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <FlairButton
                    type="button"
                    variant="primary"
                    className="px-4! py-2! text-sm!"
                    onClick={() => goTab("profile")}
                  >
                    Edit profile
                  </FlairButton>
                  <FlairButton
                    href={`/profile/${user.id}`}
                    variant="stroke"
                    className="px-4! py-2! text-sm!"
                  >
                    Public profile
                  </FlairButton>
                </div>
              </div>
            </>
          ) : null}

          {tab === "record" ? (
            <div className="space-y-5 rounded-2xl border border-line bg-elev p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Sudoku Championship Record
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Verified server games, disqualifications, and first-solver
                    pattern claims.
                  </p>
                </div>
                <FlairButton
                  href="/play"
                  variant="primary"
                  className="px-4! py-2! text-xs!"
                >
                  Play Ranked
                </FlairButton>
              </div>

              {sudokuProfile ? (
                <>
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      ["Played", sudokuProfile.stats.gamesPlayed],
                      ["Solved", sudokuProfile.stats.totalSolved],
                      ["Disqualified", sudokuProfile.stats.disqualified],
                      ["Month Pts", sudokuProfile.stats.monthPoints],
                      ["Year Pts", sudokuProfile.stats.yearPoints],
                      ["Streak", sudokuProfile.stats.currentStreak],
                    ].map(([label, val]) => (
                      <div
                        key={String(label)}
                        className="rounded-xl border border-line bg-surface p-3"
                      >
                        <dt className="font-mono text-[10px] tracking-wider text-muted uppercase">
                          {label}
                        </dt>
                        <dd className="mt-1 font-display text-xl font-bold text-body">
                          {val}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <div>
                    <h3 className="font-display text-base font-bold text-body">
                      Recent Server Games
                    </h3>
                    {sudokuProfile.recentGames.length === 0 ? (
                      <p className="mt-2 text-sm text-muted">
                        No games played yet.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {sudokuProfile.recentGames.map((g) => (
                          <li
                            key={g.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                  g.status === "solved"
                                    ? "bg-signal/20 text-signal"
                                    : g.status === "disqualified"
                                      ? "bg-danger/15 text-danger"
                                      : "bg-brand/15 text-brand-ink"
                                }`}
                              >
                                {g.status}
                              </span>
                              <span className="font-semibold capitalize">
                                {g.difficulty}
                              </span>
                              {g.pointsAwarded > 0 ? (
                                <span className="font-mono text-xs text-brand-ink">
                                  +{g.pointsAwarded} pts
                                </span>
                              ) : null}
                            </span>
                            <span className="font-mono text-xs text-muted">
                              {g.mistakes}/3 mistakes · {g.durationSec}s
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted">Loading record…</p>
              )}
            </div>
          ) : null}

          {tab === "winner-ad" ? (
            <div className="space-y-5 rounded-2xl border border-line bg-elev p-5 sm:p-6">
              <div>
                <span className="rounded-full bg-brand/15 px-2.5 py-0.5 font-mono text-2xs font-semibold tracking-wider text-brand-ink uppercase">
                  Monthly Champion Perk · Prize Bond Ready
                </span>
                <h2 className="mt-2 font-display text-xl font-bold">
                  30-Day Free Ecosystem Winner Ad
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Every Monthly &amp; Yearly Sudoku Champion gets a free 30-day
                  sponsored card displayed across Locate, Tic-Tac-Toe, Social,
                  and Online Photoshop. Upcoming seasons will add Prize Bond &amp;
                  real-money rewards on top of the exact same server rankings.
                </p>
              </div>

              {eligibleAward ? (
                <form
                  onSubmit={(e) => void onSubmitWinnerAd(e)}
                  noValidate
                  className="space-y-4 rounded-2xl border border-brand/40 bg-surface p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-base font-bold text-body">
                      Active Award: {eligibleAward.periodKey} (
                      {eligibleAward.periodType})
                    </p>
                    {eligibleAward.adExpiresAt ? (
                      <span className="font-mono text-xs text-brand-ink">
                        Runs until{" "}
                        {new Date(eligibleAward.adExpiresAt).toLocaleDateString()}
                      </span>
                    ) : null}
                  </div>

                  <label className="block">
                    <span className="text-sm font-medium text-body">
                      Ad Headline
                    </span>
                    <input
                      value={adHeadline}
                      onChange={(e) => setAdHeadline(e.target.value)}
                      maxLength={100}
                      placeholder="e.g. Hire Acme Studio — Fast Next.js & Product Design"
                      aria-invalid={Boolean(adErrors.headline)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-elev px-4 py-2.5 text-sm outline-none focus:border-brand-500"
                    />
                    {adErrors.headline ? (
                      <span className="mt-1 block text-xs text-danger" role="alert">
                        {adErrors.headline}
                      </span>
                    ) : null}
                  </label>

                  <label className="block">
                    <span className="text-sm font-medium text-body">
                      Short Description
                    </span>
                    <textarea
                      value={adBody}
                      onChange={(e) => setAdBody(e.target.value)}
                      maxLength={220}
                      rows={3}
                      placeholder="Tell visitors across our apps what you built or offer (8–220 chars)."
                      aria-invalid={Boolean(adErrors.body)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-elev px-4 py-2.5 text-sm outline-none focus:border-brand-500"
                    />
                    {adErrors.body ? (
                      <span className="mt-1 block text-xs text-danger" role="alert">
                        {adErrors.body}
                      </span>
                    ) : null}
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-sm font-medium text-body">
                        Destination URL (https://)
                      </span>
                      <input
                        value={adUrl}
                        onChange={(e) => setAdUrl(e.target.value)}
                        maxLength={500}
                        placeholder="https://example.com"
                        aria-invalid={Boolean(adErrors.url)}
                        className="mt-1.5 w-full rounded-xl border border-line bg-elev px-4 py-2.5 text-sm outline-none focus:border-brand-500"
                      />
                      {adErrors.url ? (
                        <span
                          className="mt-1 block text-xs text-danger"
                          role="alert"
                        >
                          {adErrors.url}
                        </span>
                      ) : null}
                    </label>

                    <label className="block">
                      <span className="text-sm font-medium text-body">
                        Button Label
                      </span>
                      <input
                        value={adCta}
                        onChange={(e) => setAdCta(e.target.value)}
                        maxLength={32}
                        placeholder="Visit site"
                        aria-invalid={Boolean(adErrors.cta)}
                        className="mt-1.5 w-full rounded-xl border border-line bg-elev px-4 py-2.5 text-sm outline-none focus:border-brand-500"
                      />
                      {adErrors.cta ? (
                        <span
                          className="mt-1 block text-xs text-danger"
                          role="alert"
                        >
                          {adErrors.cta}
                        </span>
                      ) : null}
                    </label>
                  </div>

                  <div>
                    <span className="text-sm font-medium text-body">
                      Card Pattern Style
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {AD_DESIGNS.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setAdDesign(d.id)}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            adDesign === d.id
                              ? "border-brand bg-brand/15 text-brand-ink"
                              : "border-line bg-elev text-muted hover:text-body"
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <FlairButton
                    type="submit"
                    variant="primary"
                    disabled={savingAd}
                    className="px-5! py-2.5! text-sm!"
                  >
                    {savingAd ? "Publishing…" : "Publish 30-Day Winner Ad"}
                  </FlairButton>
                </form>
              ) : (
                <div className="rounded-2xl border border-dashed border-line bg-surface p-5">
                  <p className="font-display text-base font-bold text-body">
                    Finish #1 in a Monthly or Yearly Championship to unlock this
                    slot
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Your current monthly rank:{" "}
                    <strong className="text-body">
                      {arena?.myStanding?.monthRank
                        ? `#${arena.myStanding.monthRank} (${arena.myStanding.monthPoints} pts)`
                        : "Not ranked yet"}
                    </strong>
                    . Finish #1 when the month closes and this form unlocks
                    automatically for 30 days!
                  </p>
                  <div className="mt-4">
                    <FlairButton
                      href="/play"
                      variant="primary"
                      className="px-5! py-2.5! text-sm!"
                    >
                      Climb the Playground Leaderboard
                    </FlairButton>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {tab === "profile" ? (
            <form
              onSubmit={(e) => void onSubmit(e)}
              noValidate
              className="space-y-5 rounded-2xl border border-line bg-elev p-5 sm:p-6"
            >
              <div>
                <h2 className="font-display text-xl font-bold">Profile</h2>
                <p className="mt-1 text-sm text-muted">
                  Updates sync immediately across wpseemol, Locate, Tic-Tac-Toe,
                  and Sudoku.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="text-sm font-medium">First name</span>
                  <input
                    value={firstName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setFirstName(next);
                      const checked = validateNamePart(next, "First name", {
                        required: true,
                      });
                      setFirstNameError(checked.ok ? null : checked.error || null);
                    }}
                    placeholder="Seemol"
                    maxLength={60}
                    required
                    className={`mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 ${
                      firstNameError ? "border-danger" : ""
                    }`}
                    autoComplete="given-name"
                  />
                  {firstNameError ? (
                    <span className="mt-1.5 block text-xs text-danger" role="alert">
                      {firstNameError}
                    </span>
                  ) : null}
                </label>
                <div className="block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">Middle name</span>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={skipMiddleName}
                        onChange={(e) => {
                          const skip = e.target.checked;
                          setSkipMiddleName(skip);
                          if (skip) {
                            setMiddleName("");
                            setMiddleNameError(null);
                          }
                        }}
                        className="size-4 rounded border accent-brand-500"
                      />
                      Skip
                    </label>
                  </div>
                  <input
                    value={middleName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setMiddleName(next);
                      const checked = validateNamePart(next, "Middle name", {
                        required: false,
                      });
                      setMiddleNameError(checked.ok ? null : checked.error || null);
                    }}
                    placeholder={skipMiddleName ? "Skipped" : "e.g. Kumar"}
                    maxLength={60}
                    disabled={skipMiddleName}
                    className={`mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                      middleNameError ? "border-danger" : ""
                    }`}
                    autoComplete="additional-name"
                  />
                  {middleNameError ? (
                    <span className="mt-1.5 block text-xs text-danger" role="alert">
                      {middleNameError}
                    </span>
                  ) : null}
                </div>
                <label className="block">
                  <span className="text-sm font-medium">Last name</span>
                  <input
                    value={lastName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setLastName(next);
                      const checked = validateNamePart(next, "Last name", {
                        required: true,
                      });
                      setLastNameError(checked.ok ? null : checked.error || null);
                    }}
                    placeholder="Chakroborti"
                    maxLength={60}
                    required
                    className={`mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 ${
                      lastNameError ? "border-danger" : ""
                    }`}
                    autoComplete="family-name"
                  />
                  {lastNameError ? (
                    <span className="mt-1.5 block text-xs text-danger" role="alert">
                      {lastNameError}
                    </span>
                  ) : null}
                </label>
              </div>
              <label className="block">
                <span className="text-sm font-medium">Username</span>
                <input
                  value={username}
                  onChange={(e) => {
                    const next = e.target.value;
                    setUsername(next);
                    const checked = validateUsername(next);
                    setUsernameError(checked.ok ? null : checked.error || null);
                  }}
                  placeholder="e.g. seemol"
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_]*"
                  className={`mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 ${
                    usernameError ? "border-danger" : ""
                  }`}
                  autoComplete="username"
                />
                {usernameError ? (
                  <span className="mt-1.5 block text-xs text-danger" role="alert">
                    {usernameError}
                  </span>
                ) : (
                  <span className="mt-1.5 block text-xs text-muted">
                    Optional · 3–32 chars · letters, numbers, underscore
                  </span>
                )}
              </label>
              <label className="block">
                <span className="text-sm font-medium">Email</span>
                <input
                  value={user.email}
                  readOnly
                  className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted outline-none"
                />
              </label>
              <FlairButton
                type="submit"
                variant="primary"
                disabled={
                  saving ||
                  Boolean(usernameError) ||
                  Boolean(firstNameError) ||
                  Boolean(middleNameError) ||
                  Boolean(lastNameError)
                }
              >
                {saving ? "Saving…" : "Save profile"}
              </FlairButton>
            </form>
          ) : null}

          {tab === "privacy" ? (
            <PrivacyForm user={user} onSaved={setUser} />
          ) : null}

          {tab === "photo" ? (
            <div className="space-y-5 rounded-2xl border border-line bg-elev p-5 sm:p-6">
              <div>
                <h2 className="font-display text-xl font-bold">Profile photo</h2>
                <p className="mt-1 text-sm text-muted">
                  Crop, resize, and set quality before upload (max 100&nbsp;KB).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <UserAvatar
                  src={photo}
                  name={user.name || displayName(user)}
                  size={96}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={PROFILE_SOURCE.acceptAttr}
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                      onPickImage(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                  />
                  <FlairButton
                    type="button"
                    variant="ghost"
                    className="px-4! py-2! text-sm!"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? "Uploading…" : "Upload image"}
                  </FlairButton>
                  {user.imageUrl ? (
                    <FlairButton
                      type="button"
                      variant="stroke"
                      className="px-4! py-2! text-sm!"
                      disabled={uploading}
                      onClick={() => void onResetToGmailPhoto()}
                    >
                      Use Gmail photo
                    </FlairButton>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {tab === "security" ? (
            <div className="space-y-5 rounded-2xl border border-line bg-elev p-5 sm:p-6">
              <div>
                <h2 className="font-display text-xl font-bold">Security</h2>
                <p className="mt-1 text-sm text-muted">
                  Sudoku uses shared wpseemol Google OAuth. Logging out here also
                  logs out your session on wpseemol, Locate, and Tic-Tac-Toe.
                </p>
              </div>
              <dl
                className={`grid gap-3 text-sm ${
                  isAdmin ? "sm:grid-cols-2" : ""
                }`}
              >
                <div className="rounded-xl border border-line bg-surface px-4 py-3">
                  <dt className="text-muted">Sign-in method</dt>
                  <dd className="mt-1 font-medium">Shared Google OAuth</dd>
                </div>
                {isAdmin ? (
                  <div className="rounded-xl border border-line bg-surface px-4 py-3">
                    <dt className="text-muted">Role</dt>
                    <dd className="mt-1 font-medium capitalize">{user.role}</dd>
                  </div>
                ) : null}
              </dl>
              <FlairButton
                type="button"
                variant="stroke"
                onClick={() => void logout()}
              >
                Log out everywhere
              </FlairButton>
            </div>
          ) : null}

          <InlineAd pool={["banner", "responsive"]} />

          <Link
            href="/play"
            className="inline-block text-sm text-muted hover:text-body"
          >
            ← Back to Playground
          </Link>
        </div>
      </div>

      {pendingFile ? (
        <ImageSaveForWebModal
          file={pendingFile}
          onCancel={() => {
            if (!uploading) setPendingFile(null);
          }}
          onConfirm={onConfirmOptimized}
        />
      ) : null}
    </section>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <section className="shell py-24 text-center text-muted">
          Loading dashboard…
        </section>
      }
    >
      <AccountInner />
    </Suspense>
  );
}
