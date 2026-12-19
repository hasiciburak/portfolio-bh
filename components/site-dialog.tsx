"use client";

import { useLayoutEffect, useRef } from "react";

import { lockPageScroll } from "@/lib/page-scroll-lock";

import styles from "./site-dialog.module.css";

interface SiteDialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  className?: string;
  /** Fill the screen on a phone. */
  sheet?: boolean;
  /** Takes focus on open. Without it the dialog itself does. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}

/**
 * Modal shell: focus containment, Escape, click-outside and the page scroll lock.
 * The browser hands focus back to whatever opened it when it closes.
 */
export const SiteDialog = ({
  open,
  onClose,
  labelledBy,
  className = "",
  sheet = false,
  initialFocusRef,
  children,
}: SiteDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return undefined;

    const release = lockPageScroll();
    dialog.showModal();
    (initialFocusRef?.current ?? dialog).focus({ preventScroll: true });

    return () => {
      dialog.close();
      release();
    };
  }, [open, initialFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      data-sheet={sheet ? "" : undefined}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        if (event.target !== dialogRef.current) return;
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        // Only when the browser closed it by itself; our own close is already
        // reflected in `open`, and a quick reopen must not be undone.
        if (open && !dialogRef.current?.open) onClose();
      }}
      // Both ends of the click have to land on the backdrop, so dragging a text
      // selection out of the search field does not dismiss the dialog.
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === dialogRef.current;
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === dialogRef.current) onClose();
      }}
      className={`${styles.dialog} ${className}`}
    >
      {children}
    </dialog>
  );
};
