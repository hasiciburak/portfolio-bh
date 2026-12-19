"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";

import type { BookingDialogProps } from "@/components/booking-dialog";
import type { CommandMenuProps, CommandMenuProject } from "@/components/command-menu";
import { CAL_BOOKING_URL } from "@/lib/cal";
import { isApplePlatform } from "@/lib/use-shortcut-label";

interface SiteActions {
  openBooking: () => void;
  openCommandMenu: () => void;
  /** Fetches our own dialog code on hover or focus. Never contacts Cal.com. */
  preloadBooking: () => void;
  preloadCommandMenu: () => void;
}

const SiteActionsContext = createContext<SiteActions | null>(null);

export const useSiteActions = (): SiteActions => {
  const context = useContext(SiteActionsContext);
  if (!context) {
    throw new Error("useSiteActions must be used within a SiteActionsProvider");
  }
  return context;
};

const importBooking = () => import("@/components/booking-dialog");
const importCommandMenu = () => import("@/components/command-menu");

const TYPING_TARGET =
  "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

/** The entrance intro, the mobile menu and the lightbox each own the screen while up. */
const isScreenTaken = (): boolean => {
  const intro = document.documentElement.dataset.intro;
  return (
    intro === "play" ||
    intro === "reduced" ||
    document.querySelector('dialog[open], [aria-modal="true"]') !== null
  );
};

/**
 * Owns the booking dialog and the command menu. Only this listener and the two
 * triggers are in the first load; both dialogs are fetched when first needed.
 */
export const SiteActionsProvider = ({
  projects,
  children,
}: {
  projects: CommandMenuProject[];
  children: React.ReactNode;
}) => {
  const [active, setActive] = useState<"booking" | "menu" | null>(null);
  const [Booking, setBooking] = useState<ComponentType<BookingDialogProps> | null>(null);
  const [Menu, setMenu] = useState<ComponentType<CommandMenuProps> | null>(null);

  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const close = useCallback(() => setActive(null), []);

  const actions = useMemo<SiteActions>(
    () => ({
      openBooking: () => {
        setActive("booking");
        importBooking().then(
          (loaded) => setBooking(() => loaded.BookingDialog),
          // Our own chunk is unreachable: go to the booking page itself.
          () => window.location.assign(CAL_BOOKING_URL),
        );
      },
      openCommandMenu: () => {
        setActive("menu");
        importCommandMenu().then(
          (loaded) => setMenu(() => loaded.CommandMenu),
          () => setActive(null),
        );
      },
      preloadBooking: () => void importBooking().catch(() => undefined),
      preloadCommandMenu: () => void importCommandMenu().catch(() => undefined),
    }),
    [],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // One modifier per platform: Ctrl+K on a Mac is "delete to end of line".
      const modifier = isApplePlatform()
        ? event.metaKey && !event.ctrlKey
        : event.ctrlKey && !event.metaKey;
      if (
        !modifier ||
        event.key.toLowerCase() !== "k" ||
        event.altKey ||
        event.shiftKey ||
        event.repeat ||
        event.defaultPrevented
      ) {
        return;
      }

      if (activeRef.current === "menu") {
        event.preventDefault();
        setActive(null);
        return;
      }

      const target = event.target;
      if (target instanceof Element && target.closest(TYPING_TARGET)) return;
      if (isScreenTaken()) return;

      event.preventDefault();
      actions.openCommandMenu();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actions]);

  return (
    <SiteActionsContext.Provider value={actions}>
      {children}
      {Menu && active === "menu" ? (
        <Menu projects={projects} onClose={close} onBook={actions.openBooking} />
      ) : null}
      {/* Stays mounted once opened, so closing by accident keeps a half-made booking. */}
      {Booking ? <Booking open={active === "booking"} onClose={close} /> : null}
    </SiteActionsContext.Provider>
  );
};
