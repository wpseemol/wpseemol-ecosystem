import { renderShareOgImage, shareOgAlt, shareOgSize } from "@/lib/share-og-image";

export const alt = shareOgAlt;
export const size = shareOgSize;
export const contentType = "image/png";

export default function OpengraphImage() {
    return renderShareOgImage();
}
