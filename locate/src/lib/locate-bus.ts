import { useSyncExternalStore } from "react";

/**
 * Tiny shared channel between the mobile tab bar's Locate button and the
 * tool page: the button asks for a GPS fix, the tool reports when it's busy.
 */
type State = { busy: boolean };

let state: State = { busy: false };
let handler: (() => void) | null = null;
let pending = false;
const listeners = new Set<() => void>();

export function setLocateBusy(busy: boolean) {
    if (state.busy === busy) return;
    state = { busy };
    listeners.forEach((l) => l());
}

export function useLocateBusy() {
    return useSyncExternalStore(
        (cb) => {
            listeners.add(cb);
            return () => listeners.delete(cb);
        },
        () => state.busy,
        () => false,
    );
}

/** The tool page registers its locate action; a request made before it mounted runs now. */
export function registerLocateHandler(fn: () => void) {
    handler = fn;
    if (pending) {
        pending = false;
        fn();
    }
    return () => {
        if (handler === fn) handler = null;
        setLocateBusy(false);
    };
}

/** Run locate now if the tool page is open, otherwise queue it for when it opens. */
export function requestLocate() {
    if (handler) handler();
    else pending = true;
}
