"use client";

import { useEffect, useState } from "react";
import { FieldError } from "./field-error";
import { PhotoPrivacySwitch } from "./photo-privacy-switch";
import { Sheet } from "./sheet";
import UserAvatar from "./UserAvatar";
import {
    findPeople,
    sendPlace,
    setRecipientPhotos,
    unsendPlace,
} from "@/lib/place-friends";
import { checkText, LIMITS } from "@/lib/form-validation";
import type { PersonCard, SavedPlace } from "@/lib/places";

type Props = {
    place: SavedPlace;
    onChange: (p: SavedPlace) => void;
    onClose: () => void;
};

const INPUT =
    "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] text-body outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500";

function PersonRow({
    person,
    action,
}: {
    person: PersonCard;
    action: React.ReactNode;
}) {
    return (
        <li className="flex items-center gap-3 py-2.5">
            <UserAvatar src={person.image} name={person.name} size={38} />
            <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-body">{person.name}</p>
                {person.username ? (
                    <p className="truncate text-[12px] text-muted">@{person.username}</p>
                ) : null}
            </div>
            {action}
        </li>
    );
}

/** Send a saved place to another wpseemol user — it lands in their "Shared with me". */
export function SendPlaceSheet({ place, onChange, onClose }: Props) {
    const hasPhotos = place.photos.length > 0;
    const [query, setQuery] = useState("");
    const [friends, setFriends] = useState<PersonCard[] | null>(null);
    const [results, setResults] = useState<PersonCard[]>([]);
    const [searching, setSearching] = useState(false);
    const [showPhotos, setShowPhotos] = useState(place.photosPublic);
    const [note, setNote] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        const q = query.trim();
        const t = window.setTimeout(
            () => {
                if (q.length >= 2) setSearching(true);
                findPeople(q.length >= 2 ? q : "")
                    .then((data) => {
                        if (!alive) return;
                        setFriends(data.friends);
                        setResults(data.results);
                    })
                    .catch((err) => alive && setError(err instanceof Error ? err.message : "Could not load people."))
                    .finally(() => alive && setSearching(false));
            },
            q ? 300 : 0,
        );
        return () => {
            alive = false;
            window.clearTimeout(t);
        };
    }, [query]);

    const sentIds = new Set(place.sharedWith.map((s) => s.user.id));

    async function run(id: string, fn: () => Promise<SavedPlace>) {
        setBusyId(id);
        setError(null);
        try {
            onChange(await fn());
        } catch (err) {
            setError(err instanceof Error ? err.message : "Something went wrong.");
        } finally {
            setBusyId(null);
        }
    }

    const noteCheck = checkText("Note", note, LIMITS.note);

    const send = (person: PersonCard) => {
        if (noteCheck.error) return;
        return run(person.id, () =>
            sendPlace(place.id, {
                toUserId: person.id,
                showPhotos: hasPhotos && showPhotos,
                note: noteCheck.value,
            }),
        );
    };

    const sendButton = (person: PersonCard) =>
        sentIds.has(person.id) ? (
            <span className="rounded-lg bg-brand-500/12 px-3 py-1.5 text-[13px] font-semibold text-brand-ink">
                Sent ✓
            </span>
        ) : (
            <button
                type="button"
                disabled={busyId != null || Boolean(noteCheck.error)}
                onClick={() => void send(person)}
                className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-[13px] font-semibold text-white disabled:opacity-60"
            >
                {busyId === person.id ? "Sending…" : "Send"}
            </button>
        );

    const searchMode = query.trim().length >= 2;
    const list = searchMode ? results : (friends ?? []);

    return (
        <Sheet title={`Send “${place.name}”`} onClose={onClose}>
            <div className="flex flex-col gap-4">
                <p className="text-[14px] text-muted">
                    Goes to their <span className="text-body">Saved → Shared with me</span> on
                    Locate — no link to copy.
                </p>

                {hasPhotos ? (
                    <PhotoPrivacySwitch
                        checked={showPhotos}
                        onChange={setShowPhotos}
                        label={`Let them see the ${place.photos.length} photo${place.photos.length > 1 ? "s" : ""}`}
                        description="You can change this for each person later."
                    />
                ) : null}

                <div>
                    <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={LIMITS.note}
                        placeholder="Add a note (optional) — e.g. Come at 7pm"
                        className={`${INPUT} ${noteCheck.error ? "border-danger" : ""}`}
                        aria-invalid={Boolean(noteCheck.error)}
                        aria-describedby={noteCheck.error ? "send-note-error" : undefined}
                    />
                    <FieldError id="send-note-error" error={noteCheck.error} />
                </div>

                <div>
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        maxLength={60}
                        placeholder="Search by username or email"
                        className={INPUT}
                        autoComplete="off"
                    />
                    <p className="mt-3 font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                        {searchMode ? "Results" : "Your friends"}
                    </p>
                    {friends === null || searching ? (
                        <p className="py-4 text-center text-sm text-muted">Loading…</p>
                    ) : list.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted">
                            {searchMode
                                ? "Nobody found. Try their exact username or Gmail."
                                : "No friends yet — search anyone by username above."}
                        </p>
                    ) : (
                        <ul className="divide-y divide-line">
                            {list.map((p) => (
                                <PersonRow key={p.id} person={p} action={sendButton(p)} />
                            ))}
                        </ul>
                    )}
                </div>

                {place.sharedWith.length ? (
                    <div className="rounded-xl border border-line bg-surface px-3.5 py-2">
                        <p className="pt-1 font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                            Sent to {place.sharedWith.length}
                        </p>
                        <ul className="divide-y divide-line">
                            {place.sharedWith.map((s) => (
                                <PersonRow
                                    key={s.shareId}
                                    person={s.user}
                                    action={
                                        <div className="flex items-center gap-2">
                                            {hasPhotos ? (
                                                <button
                                                    type="button"
                                                    disabled={busyId != null}
                                                    onClick={() =>
                                                        void run(s.shareId, () =>
                                                            setRecipientPhotos(place.id, s.shareId, !s.showPhotos),
                                                        )
                                                    }
                                                    className={`rounded-lg border px-2 py-1 text-[12px] disabled:opacity-60 ${
                                                        s.showPhotos
                                                            ? "border-brand-500/60 text-brand-ink"
                                                            : "border-line text-muted"
                                                    }`}
                                                    aria-pressed={s.showPhotos}
                                                >
                                                    {s.showPhotos ? "Photos on" : "Photos off"}
                                                </button>
                                            ) : null}
                                            <button
                                                type="button"
                                                disabled={busyId != null}
                                                onClick={() => void run(s.shareId, () => unsendPlace(place.id, s.shareId))}
                                                className="rounded-lg border border-line px-2 py-1 text-[12px] text-danger disabled:opacity-60"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    }
                                />
                            ))}
                        </ul>
                    </div>
                ) : null}

                {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
            </div>
        </Sheet>
    );
}
