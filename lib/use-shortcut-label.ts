"use client";

import { useSyncExternalStore } from "react";

export const isApplePlatform = (): boolean =>
  /Mac|iPhone|iPad|iPod/.test(navigator.platform);

const subscribe = () => () => undefined;

/** The command menu shortcut as this machine writes it; `null` until hydrated. */
export const useShortcutLabel = (): string | null =>
  useSyncExternalStore(
    subscribe,
    () => (isApplePlatform() ? "⌘K" : "Ctrl K"),
    () => null,
  );
