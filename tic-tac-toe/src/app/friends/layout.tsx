import type { ReactNode } from "react";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Friends");

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
