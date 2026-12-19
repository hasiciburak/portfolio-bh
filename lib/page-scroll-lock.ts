import { ScrollSmoother } from "gsap/ScrollSmoother";

let holders = 0;
let restoreStyles: (() => void) | null = null;

/**
 * Holds the page still behind an open dialog. Returns the release function.
 *
 * Two mechanisms because the page scrolls two ways: ScrollSmoother drives it on
 * desktop and has to be paused, while touch devices and reduced-motion visitors
 * scroll natively and need `overflow: hidden`. Pausing keeps nested scrolling, so
 * the dialog's own content still scrolls.
 *
 * Counted, so one dialog handing over to another never frees the page in between.
 */
export const lockPageScroll = (): (() => void) => {
  holders += 1;

  if (holders === 1) {
    const { body, documentElement: root } = document;
    const { overflow } = body.style;
    const { scrollbarGutter } = root.style;

    // A classic scrollbar would otherwise vanish and shift the page sideways.
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    body.style.overflow = "hidden";
    ScrollSmoother.get()?.paused(true);

    restoreStyles = () => {
      body.style.overflow = overflow;
      root.style.scrollbarGutter = scrollbarGutter;
    };
  }

  let released = false;

  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0) return;

    restoreStyles?.();
    restoreStyles = null;
    ScrollSmoother.get()?.paused(false);
  };
};
