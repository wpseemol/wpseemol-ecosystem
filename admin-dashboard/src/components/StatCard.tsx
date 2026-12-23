import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  loading,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  loading?: boolean;
}) {
  return (
    <Card className="min-w-0 gap-2 px-4 py-4 sm:gap-3 sm:px-5 sm:py-5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs text-muted sm:text-sm">{label}</p>
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-500/10 text-brand-ink sm:size-8">
          <Icon className="size-3.5 sm:size-4" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-7 w-20 sm:h-8 sm:w-24" />
      ) : (
        <p className="truncate font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p>
      )}
      {hint ? <p className="line-clamp-2 text-2xs text-muted sm:text-xs">{hint}</p> : null}
    </Card>
  );
}
