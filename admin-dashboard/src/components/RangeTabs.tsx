import { useAppDispatch, useAppSelector } from "@/store";
import { setVisitDays, VISIT_RANGES, type VisitRange } from "@/store/ui-slice";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** 7 / 30 / 90-day switch — shared (Redux) between Overview and Visitors. */
export function RangeTabs() {
  const days = useAppSelector((s) => s.ui.visitDays);
  const dispatch = useAppDispatch();
  return (
    <Tabs value={String(days)} onValueChange={(v) => dispatch(setVisitDays(Number(v) as VisitRange))} className="w-full sm:w-auto">
      <TabsList className="w-full sm:w-auto">
        {VISIT_RANGES.map((r) => (
          <TabsTrigger key={r} value={String(r)} className="flex-1 sm:flex-none">
            {r} days
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
