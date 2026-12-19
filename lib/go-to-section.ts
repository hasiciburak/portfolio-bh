import { scrollToSectionId } from "@/lib/scroll-to-section";

/** Give up on a section that never appears, e.g. a navigation that failed. */
const APPEAR_TIMEOUT_MS = 8000;

/** Frames the page height has to hold still before a section's position is trusted. */
const STABLE_FRAMES = 8;

/** Longest the smooth scroll takes before focus moves regardless. */
const ARRIVE_TIMEOUT_MS = 2500;

let latestRequest = 0;

/** Moves focus to where the visitor was taken, so the next Tab continues from there. */
const focusSection = (section: HTMLElement) => {
  if (!section.hasAttribute("tabindex")) {
    section.tabIndex = -1;
    section.style.outline = "none";
    section.addEventListener(
      "blur",
      () => {
        section.removeAttribute("tabindex");
        section.style.outline = "";
      },
      { once: true },
    );
  }
  section.focus({ preventScroll: true });
};

/**
 * Scrolls to a home-page section, waiting for it first when the visitor is still
 * on their way from another page. Pinned sections add their spacers a few frames
 * after the route renders, so the target is only read once the height settles.
 */
export const goToSection = (id: string): void => {
  latestRequest += 1;
  const request = latestRequest;
  const started = performance.now();
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  let height = -1;
  let stable = document.getElementById(id) ? STABLE_FRAMES : 0;

  const arrive = (section: HTMLElement) => {
    const focusedBefore = document.activeElement;
    const left = performance.now();

    const check = () => {
      // A newer command, or the visitor moved on by themselves: leave focus alone.
      if (request !== latestRequest || document.activeElement !== focusedBefore) return;

      const offset = Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      const isThere = Math.abs(section.getBoundingClientRect().top - offset) < 2;
      if (isThere || performance.now() - left > ARRIVE_TIMEOUT_MS) {
        focusSection(section);
        return;
      }
      requestAnimationFrame(check);
    };

    check();
  };

  const seek = () => {
    if (request !== latestRequest) return;

    const section = document.getElementById(id);
    const nextHeight = document.documentElement.scrollHeight;
    stable = section && nextHeight === height ? stable + 1 : section ? stable : 0;
    height = nextHeight;

    if (section && stable >= STABLE_FRAMES) {
      scrollToSectionId(id, prefersReducedMotion);
      arrive(section);
      return;
    }
    if (performance.now() - started < APPEAR_TIMEOUT_MS) requestAnimationFrame(seek);
  };

  seek();
};
