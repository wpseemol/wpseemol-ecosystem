/** wpseemol's `>_` shell-prompt mark (same chevron path as the main site logo). */
export function WpseemolMark({ className = "h-6 w-6" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
            <path
                d="M4 6.5 11 12l-7 5.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <rect x="13" y="16.4" width="7.5" height="2.4" rx="1.2" fill="currentColor" />
        </svg>
    );
}
