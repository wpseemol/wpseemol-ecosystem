import type { LucideIcon } from "lucide-react";
import { Progress, Skeleton } from "@/components/ui/misc";
import { formatBytes, percent } from "@/lib/format";
import { cn } from "@/lib/utils";

/** "Used of limit" meter for the free-tier quotas. */
export function UsageMeter({
  label,
  icon: Icon,
  used,
  limit,
  loading,
  note,
}: {
  label: string;
  icon: LucideIcon;
  used: number | null | undefined;
  limit: number;
  loading?: boolean;
  note?: string;
}) {
  const pct = percent(used ?? 0, limit);
  const tone = pct >= 90 ? "text-danger" : pct >= 70 ? "text-warning" : "text-muted";
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <Icon className="size-4 text-muted" />
          {label}
        </span>
        {loading ? (
          <Skeleton className="h-4 w-12" />
        ) : (
          <span className={cn("font-mono text-xs", tone)}>{pct.toFixed(pct < 10 ? 1 : 0)}%</span>
        )}
      </div>
      <Progress value={loading ? 0 : pct} />
      <p className="text-xs text-muted">
        {loading ? (
          "Measuring…"
        ) : (
          <>
            <span className="font-medium text-body">{formatBytes(used)}</span> of {formatBytes(limit)} free tier
            {note ? ` · ${note}` : ""}
          </>
        )}
      </p>
    </div>
  );
}
