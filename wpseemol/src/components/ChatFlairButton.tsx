"use client";

import { usePathname } from "next/navigation";
import FlairButton from "./FlairButton";

/** Floating contact FAB — GSAP `button__flair` fill on hover. */
export default function ChatFlairButton() {
  const pathname = usePathname();
  if (pathname === "/contact") return null;

  // Phones use the "Hire me" tab in MobileTabBar instead. Tablets on /account
  // still show that page's bottom tab bar, so sit above it there.
  const aboveTabBar = pathname.startsWith("/account");

  return (
    <div
      className={`pointer-events-none fixed right-6 z-50 max-md:hidden ${
        aboveTabBar
          ? "bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-6"
          : "bottom-6"
      }`}
    >
      <FlairButton
        href="/contact"
        variant="solid"
        flairColor="#0a0a0a"
        aria-label="Start a conversation — contact Seemol"
        className="pointer-events-auto h-14! w-14! min-h-14! min-w-14! rounded-full! px-0! py-0! shadow-[0_10px_30px_-12px_rgb(0_0_0/0.55)]"
      >
        <span className="sr-only">Chat / contact</span>
        <svg
          viewBox="0 0 24 24"
          width={22}
          height={22}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M4.5 18.5 6 14a7.5 7.5 0 1 1 2.6 3.4l-4.1 1.1Z" />
          <circle cx="9.2" cy="12" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="12" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      </FlairButton>
    </div>
  );
}
