"use client";

type Props = {
    checked: boolean;
    onChange: (next: boolean) => void;
    disabled?: boolean;
    label?: string;
    description?: string;
};

/** iOS-style switch row used for "who can see my photos". */
export function PhotoPrivacySwitch({
    checked,
    onChange,
    disabled,
    label = "Show photos when I share",
    description = "Off: photos stay private — only you see them.",
}: Props) {
    return (
        <label className={`flex items-start justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 ${disabled ? "opacity-60" : "cursor-pointer"}`}>
            <span className="min-w-0">
                <span className="block text-[14px] font-medium text-body">{label}</span>
                <span className="mt-0.5 block text-[12px] text-muted">{description}</span>
            </span>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={label}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-brand-600" : "bg-line"}`}
            >
                <span
                    className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`}
                />
            </button>
        </label>
    );
}
