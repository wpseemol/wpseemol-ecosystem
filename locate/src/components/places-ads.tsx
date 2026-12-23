"use client";

import type { ReactNode } from "react";
import { InlineAd, WithFeedAds as FeedAds } from "@/components/InlineAd";

export { InlineAd };

/** Slim banner under the page header (both tabs). */
export function PlacesTopAd() {
    return <InlineAd pool={["banner", "responsive"]} />;
}

/** Saved-place cards with a full-width sponsored row after every 4 cards. */
export function WithFeedAds<T>(props: {
    items: T[];
    every?: number;
    max?: number;
    getKey: (item: T) => string;
    render: (item: T, index: number) => ReactNode;
}) {
    return (
        <FeedAds
            {...props}
            wrapAd={(ad) => <li className="list-none lg:col-span-2">{ad}</li>}
        />
    );
}
