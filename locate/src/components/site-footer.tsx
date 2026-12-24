import { wpseemolSiteUrl } from "@/lib/site";

export function SiteFooter() {
    return (
        <footer className="border-t border-line">
            <div className="shell flex flex-col gap-1 py-4 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between">
                <p>
                    Locate ·{" "}
                    <a
                        href={wpseemolSiteUrl()}
                        className="text-brand-ink underline-offset-2 hover:underline"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Developed by WPSeemol
                    </a>
                </p>
                <p className="font-mono text-2xs uppercase tracking-[0.12em]">
                    Map data © OpenStreetMap
                </p>
            </div>
        </footer>
    );
}
