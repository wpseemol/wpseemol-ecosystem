"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  buildShareMessage,
  locatePinUrl,
  sharePhotoUrl,
  shareTitle,
  type ShareTarget,
} from "@/lib/share";
import type { Coords } from "@/lib/types";

type Props = {
  coords: Coords;
  /** Formatted street address, when the lookup finished. */
  address?: string | null;
  postcode?: string | null;
  /** Saved place details — name, landmark, public link. */
  place?: Pick<
    ShareTarget,
    | "name"
    | "landmark"
    | "postcode"
    | "shareUrl"
    | "shareImage"
    | "sharePhotoId"
  >;
  className?: string;
};

function subscribeNoop() {
  return () => {};
}

function useCanNativeShare() {
  return useSyncExternalStore(
    subscribeNoop,
    () => typeof navigator !== "undefined" && "share" in navigator,
    () => false,
  );
}

function useIsTouchDevice() {
  return useSyncExternalStore(
    subscribeNoop,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}

/* Official brand glyphs (Simple Icons, CC0). */
const WHATSAPP_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";
const MESSENGER_PATH =
  "M12 0C5.24 0 0 4.952 0 11.64c0 3.499 1.434 6.521 3.769 8.61a.96.96 0 0 1 .323.683l.065 2.135a.96.96 0 0 0 1.347.85l2.381-1.053a.96.96 0 0 1 .641-.046A13 13 0 0 0 12 23.28c6.76 0 12-4.952 12-11.64S18.76 0 12 0m6.806 7.44c.522-.03.971.567.63 1.094l-4.178 6.457a.707.707 0 0 1-.977.208l-3.87-2.504a.44.44 0 0 0-.49.007l-4.363 3.01c-.637.438-1.415-.317-.995-.966l4.179-6.457a.706.706 0 0 1 .977-.21l3.87 2.505c.15.097.344.094.491-.007l4.362-3.008a.7.7 0 0 1 .364-.13";
const TELEGRAM_PATH =
  "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z";

function Glyph({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[1.15rem] w-[1.15rem] fill-white"
      aria-hidden
    >
      <path d={path} />
    </svg>
  );
}

const BTN =
  "grid h-10 w-10 shrink-0 place-items-center rounded-full shadow-sm ring-1 ring-black/10 transition-transform hover:scale-105 active:scale-95 sm:h-9 sm:w-9";

const MENU_ITEM =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[14px] text-body transition-colors hover:bg-surface";

/**
 * One-tap "send my location" row with the real app icons. Each button opens
 * that app with the message ready — the app's own contact search does the rest.
 */
export function ShareLocation({
  coords,
  address,
  postcode,
  place,
  className = "",
}: Props) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const canNativeShare = useCanNativeShare();
  const isTouch = useIsTouchDevice();

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const target: ShareTarget = {
    lat: coords.lat,
    lng: coords.lng,
    address,
    postcode,
    ...place,
  };
  const message = buildShareMessage(target);
  const url = locatePinUrl(target);
  const title = shareTitle(target);
  const text = encodeURIComponent(message);
  const photoUrl = sharePhotoUrl(target);
  const imagePath = photoUrl ? new URL(photoUrl).pathname : null;
  const [photo, setPhoto] = useState<{ blob: Blob; file: File | null } | null>(
    null,
  );
  const noteTimer = useRef<number | undefined>(undefined);

  // Fetched ahead of the tap: share sheets and clipboard writes must start inside the click.
  useEffect(() => {
    if (!imagePath) return;
    let alive = true;
    fetch(imagePath)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!alive || !blob) return;
        const type = blob.type || "image/jpeg";
        const ext =
          type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
        const file = new File([blob], `place-photo.${ext}`, { type });
        setPhoto({
          blob,
          file: navigator.canShare?.({ files: [file] }) ? file : null,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
      setPhoto(null);
    };
  }, [imagePath]);

  function showNote(text: string, ms = 2800) {
    window.clearTimeout(noteTimer.current);
    setNote(text);
    noteTimer.current = window.setTimeout(() => setNote(null), ms);
  }

  async function copyMessage(label: string) {
    try {
      await navigator.clipboard.writeText(message);
      showNote(label);
    } catch {
      setNote(null);
    }
  }

  /** Clipboard images must be PNG; the item takes a promise so the write stays inside the click. */
  function copyPhoto(withText = false): Promise<boolean> {
    if (!photo || typeof ClipboardItem === "undefined")
      return Promise.resolve(false);
    const blob = photo.blob;
    const png = (async () => {
      if (blob.type === "image/png") return blob;
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("png"))),
          "image/png",
        ),
      );
    })();
    const item: Record<string, Promise<Blob> | Blob> = { "image/png": png };
    if (withText)
      item["text/plain"] = new Blob([message], { type: "text/plain" });
    return navigator.clipboard
      .write([new ClipboardItem(item)])
      .then(() => true)
      .catch(() => false);
  }

  /**
   * Chat links carry text only. With the photo included: phones open the share
   * sheet with the photo attached; desktops copy the photo to paste in the chat.
   */
  function sendWithPhoto(
    e: ReactMouseEvent<HTMLAnchorElement>,
    app: string,
    opts: { withText?: boolean } = {},
  ) {
    if (!photo) return false;
    if (isTouch && photo.file && canNativeShare) {
      e.preventDefault();
      void navigator
        .share({ title, text: message, files: [photo.file] })
        .catch(() => {});
      return true;
    }
    void copyPhoto(opts.withText).then((ok) =>
      showNote(
        ok
          ? `Photo copied — press Ctrl+V (⌘V on Mac) in ${app} to attach it.`
          : `Couldn't copy the photo — the Photo link in the message still opens it.`,
        7000,
      ),
    );
    return true;
  }

  async function onMore() {
    if (canNativeShare) {
      try {
        await navigator.share(
          photo?.file
            ? { title, text: message, files: [photo.file] }
            : { title, text: message },
        );
      } catch {
        /* user closed the share sheet */
      }
      return;
    }
    setMoreOpen((v) => !v);
  }

  const messengerHref = isTouch
    ? `fb-messenger://share/?link=${encodeURIComponent(url)}`
    : "https://www.messenger.com/";

  return (
    <div
      ref={rootRef}
      className={`relative flex shrink-0 items-center gap-2 ${className}`}
    >
      <a
        href={`https://wa.me/?text=${text}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => sendWithPhoto(e, "WhatsApp")}
        className={`${BTN} bg-[#25D366]`}
        aria-label="Send my location on WhatsApp"
        title="WhatsApp"
      >
        <Glyph path={WHATSAPP_PATH} />
      </a>

      <a
        href={messengerHref}
        target={isTouch ? undefined : "_blank"}
        rel="noopener noreferrer"
        onClick={(e) => {
          // Desktop Messenger can't be pre-filled: copy, then paste there.
          if (sendWithPhoto(e, "Messenger", { withText: true })) return;
          if (!isTouch)
            void copyMessage("Message copied — paste it in Messenger");
        }}
        className={`${BTN} bg-[linear-gradient(135deg,#0099ff_0%,#a033ff_55%,#ff5280_100%)]`}
        aria-label="Send my location on Messenger"
        title="Messenger"
      >
        <Glyph path={MESSENGER_PATH} />
      </a>

      <a
        href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(
          message.replace(`View pin: ${url}`, "").replace(/\n{3,}/g, "\n\n"),
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => sendWithPhoto(e, "Telegram")}
        className={`${BTN} bg-[#26A5E4]`}
        aria-label="Send my location on Telegram"
        title="Telegram"
      >
        <Glyph path={TELEGRAM_PATH} />
      </a>

      <a
        href={`sms:?&body=${text}`}
        onClick={(e) => sendWithPhoto(e, "your messages app")}
        className={`${BTN} bg-[#34C759]`}
        aria-label="Send my location by text message"
        title="Message (SMS)"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[1.15rem] w-[1.15rem] fill-white"
          aria-hidden
        >
          <path d="M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H10l-4.2 3.4A.8.8 0 0 1 4.5 21v-3H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" />
        </svg>
      </a>

      <button
        type="button"
        onClick={() => void onMore()}
        aria-haspopup={canNativeShare ? undefined : "menu"}
        aria-expanded={canNativeShare ? undefined : moreOpen}
        className={`${BTN} bg-elev text-body ring-line!`}
        aria-label="More ways to share"
        title="More"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[1.15rem] w-[1.15rem]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <circle cx="6" cy="12" r="2.2" />
          <circle cx="18" cy="6" r="2.2" />
          <circle cx="18" cy="18" r="2.2" />
          <path d="m8 11 8-4M8 13l8 4" />
        </svg>
      </button>

      {moreOpen ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-line bg-elev p-1.5 shadow-xl"
        >
          <a
            role="menuitem"
            href={`mailto:?subject=${encodeURIComponent(title)}&body=${text}`}
            onClick={(e) => {
              setMoreOpen(false);
              sendWithPhoto(e, "the email");
            }}
            className={MENU_ITEM}
          >
            <span aria-hidden>📧</span>
            Email
          </a>
          {photo ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMoreOpen(false);
                void copyPhoto().then((ok) =>
                  showNote(ok ? "Photo copied" : "Couldn't copy the photo"),
                );
              }}
              className={MENU_ITEM}
            >
              <span aria-hidden>🖼️</span>
              Copy photo
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMoreOpen(false);
              void copyMessage("Message copied");
            }}
            className={MENU_ITEM}
          >
            <span aria-hidden>📋</span>
            Copy message
          </button>
        </div>
      ) : null}

      {note ? (
        <p
          role="status"
          className="absolute right-0 top-full z-30 mt-2 w-max max-w-64 rounded-lg border border-line bg-elev px-3 py-2 text-[13px] text-body shadow-lg"
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}
