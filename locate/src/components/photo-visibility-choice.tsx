"use client";

type Props = {
    /** true = public (photos can be sent in chats and shown on a public link). */
    isPublic: boolean;
    onChange: (isPublic: boolean) => void;
    disabled?: boolean;
};

const OPTIONS = [
    {
        value: false,
        title: "Private",
        hint: "Photos stay with you. They are not sent in chats or shown on a public link.",
    },
    {
        value: true,
        title: "Public",
        hint: "Photos can be sent in WhatsApp, Messenger, and other chats. They also show if you create a public link.",
    },
] as const;

/** Two clear buttons: who can see this place's photos when it is shared. */
export function PhotoVisibilityChoice({ isPublic, onChange, disabled }: Props) {
    const active = OPTIONS.find((o) => o.value === isPublic)!;
    return (
        <div role="radiogroup" aria-label="Photo visibility" className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
                {OPTIONS.map((o) => (
                    <button
                        key={o.title}
                        type="button"
                        role="radio"
                        aria-checked={o.value === isPublic}
                        disabled={disabled}
                        onClick={() => onChange(o.value)}
                        className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-[14px] font-semibold text-body transition-colors disabled:opacity-60 ${
                            o.value === isPublic
                                ? "border-brand-500 bg-brand-500/15"
                                : "border-line bg-surface hover:border-brand-500"
                        }`}
                    >
                        <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            {o.value ? (
                                <>
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                                </>
                            ) : (
                                <>
                                    <rect x="5" y="11" width="14" height="9" rx="2" />
                                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                                </>
                            )}
                        </svg>
                        {o.title}
                    </button>
                ))}
            </div>
            <p className="text-[13px] leading-snug text-body">{active.hint}</p>
        </div>
    );
}
