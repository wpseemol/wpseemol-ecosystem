"use client";

import { useEffect, useState } from "react";
import { detectCurrency, type PriceCurrency } from "@/lib/locale-currency";

/** Small note: BDT inside Bangladesh, USD elsewhere. */
export default function CurrencyBadge({ className = "" }: { className?: string }) {
  const [currency, setCurrency] = useState<PriceCurrency>("USD");

  useEffect(() => {
    setCurrency(detectCurrency());
  }, []);

  return (
    <p
      className={`font-mono text-[10px] uppercase tracking-[0.14em] text-muted ${className}`}
    >
      {currency === "BDT"
        ? "Pricing shown in BDT · Bangladesh"
        : "Pricing shown in USD · International"}
    </p>
  );
}
