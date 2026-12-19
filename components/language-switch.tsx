"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { localePath, stripLocalePrefix } from "@/lib/site-metadata";
import { CommandMenuTrigger } from "@/components/command-menu-trigger";
import { GlassSurface } from "@/components/glass-surface";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { useTranslation } from "./language-provider";

type LanguageSwitchProps = {
  variant: "header" | "drawer";
  /**
   * Puts the command menu button at the front of the header capsule. It shares this
   * pill rather than the theme one, where a fourth glyph beside three would read as
   * a fourth theme; next to EN and TR an icon is plainly something else.
   */
  withCommandMenu?: boolean;
};

/* Same CSS-driven surfaces as ThemeSwitch, and the same <GlassSurface> capsule
   around the header variant — see the note there. */
const CHROME_HEADER = "text-zinc-900 dark:text-white";

const CHROME_DRAWER =
  "border-zinc-200/90 bg-zinc-100 text-zinc-900 dark:border-white/[0.15] dark:bg-zinc-900 dark:text-white";

const INACTIVE_LABEL =
  "text-zinc-600 hover:text-zinc-950 dark:text-white/72 dark:hover:text-white";

const INDICATOR_SURFACE =
  "bg-zinc-900 shadow-sm dark:bg-white/18 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]";

const FOCUS_RING_ACTIVE =
  "focus-visible:ring-zinc-900/35 dark:focus-visible:ring-white/40";

const FOCUS_RING_INACTIVE =
  "focus-visible:ring-zinc-950/25 dark:focus-visible:ring-white/30";

type IndicatorRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

gsap.registerPlugin(useGSAP);

const measureRectAtIndex = (
  container: HTMLDivElement,
  buttons: (HTMLButtonElement | null)[],
  index: number,
): IndicatorRect | null => {
  const activeButton = buttons[index];
  if (!activeButton) return null;

  const containerRect = container.getBoundingClientRect();
  const buttonRect = activeButton.getBoundingClientRect();

  return {
    left: buttonRect.left - containerRect.left,
    top: buttonRect.top - containerRect.top,
    width: buttonRect.width,
    height: buttonRect.height,
  };
};

const applyIndicatorPosition = (
  indicator: HTMLSpanElement,
  rect: IndicatorRect,
  animate: boolean,
  reduceMotion: boolean,
  hasPositioned: boolean,
): boolean => {
  gsap.killTweensOf(indicator);

  const props = {
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
  };

  const shouldTween = animate && !reduceMotion && hasPositioned;

  if (shouldTween) {
    gsap.to(indicator, {
      ...props,
      duration: 0.3,
      ease: "power2.inOut",
      overwrite: "auto",
      force3D: true,
    });
  } else {
    gsap.set(indicator, props);
  }

  return true;
};

const LANG_OPTIONS = [
  { id: "en" as const, label: "EN" },
  { id: "tr" as const, label: "TR" },
];

export const LanguageSwitch = ({ variant, withCommandMenu = false }: LanguageSwitchProps) => {
  const { lang } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();

  const [mounted, setMounted] = useState(false);
  const [hasMeasured, setHasMeasured] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hasPositionedRef = useRef(false);
  const prevActiveIndexRef = useRef(-1);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const activeIndex = Math.max(
    0,
    LANG_OPTIONS.findIndex((option) => option.id === lang),
  );

  useGSAP(
    (_, contextSafe) => {
      const container = containerRef.current;
      const indicator = indicatorRef.current;
      if (!mounted || !container || !indicator) return undefined;

      const safeMeasure = contextSafe ?? (<T extends (index: number, animate: boolean) => void>(fn: T) => fn);
      const safeSnap = contextSafe ?? (<T extends () => void>(fn: T) => fn);

      const measureAtIndex = safeMeasure((index: number, animate: boolean) => {
        const rect = measureRectAtIndex(container, itemRefs.current, index);
        if (!rect) return;

        const positioned = applyIndicatorPosition(
          indicator,
          rect,
          animate,
          reduceMotion,
          hasPositionedRef.current,
        );

        if (positioned) {
          hasPositionedRef.current = true;
          setHasMeasured(true);
        }
      });

      const selectionChanged = prevActiveIndexRef.current !== activeIndex;
      prevActiveIndexRef.current = activeIndex;

      if (selectionChanged) {
        measureAtIndex(activeIndex, hasPositionedRef.current);
      } else if (!hasPositionedRef.current) {
        measureAtIndex(activeIndex, false);
      } else if (!gsap.isTweening(indicator)) {
        measureAtIndex(activeIndex, false);
      }

      const snapMeasure = safeSnap(() => {
        if (gsap.isTweening(indicator)) return;
        measureAtIndex(activeIndex, false);
      });

      const resizeObserver = new ResizeObserver(snapMeasure);
      resizeObserver.observe(container);
      itemRefs.current.forEach((button) => {
        if (button) resizeObserver.observe(button);
      });

      window.addEventListener("resize", snapMeasure);

      return () => {
        resizeObserver.disconnect();
        window.removeEventListener("resize", snapMeasure);
      };
    },
    {
      scope: containerRef,
      dependencies: [mounted, activeIndex, variant, reduceMotion],
    },
  );

  const isDrawer = variant === "drawer";

  const chrome = isDrawer
    ? `relative w-full rounded-xl border p-1.5 ${CHROME_DRAWER}`
    : `relative inline-flex rounded-full p-1.5 ${CHROME_HEADER}`;

  const layout = isDrawer
    ? "grid w-full grid-cols-2 gap-1"
    : "inline-flex items-center gap-1";

  const indicatorRadius = isDrawer ? "rounded-lg" : "rounded-full";

  const handleSelect = (targetLang: "en" | "tr") => {
    if (targetLang === lang) return;

    // Strip the current locale off before re-prefixing, rather than editing the
    // path in place per direction. The old version concatenated `/tr` onto the
    // home path `/` and pushed `/tr/`, so every switch from the English home
    // page cost a 308 — and gave Google a redirecting URL to log.
    router.push(localePath(targetLang, stripLocalePrefix(pathname)));
  };

  const control = (
    <div
      ref={containerRef}
      role="group"
      aria-label="Language selection"
      className={[chrome, layout].join(" ")}
    >
      {mounted ? (
        <span
          ref={indicatorRef}
          aria-hidden
          className={[
            "pointer-events-none absolute left-0 top-0 z-0 box-border will-change-transform",
            indicatorRadius,
            INDICATOR_SURFACE,
            hasMeasured ? "opacity-100" : "opacity-0",
          ].join(" ")}
        />
      ) : null}

      {LANG_OPTIONS.map(({ id, label }, index) => {
        const pressed = lang === id;
        return (
          <button
            key={id}
            ref={(node) => {
              itemRefs.current[index] = node;
            }}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={pressed}
            onClick={() => handleSelect(id)}
            className={[
              "relative z-[1] min-w-0 outline-none transition-colors duration-200 focus-visible:ring-2",
              isDrawer
                ? "flex h-9 items-center justify-center gap-1.5 rounded-lg px-2"
                : "flex size-9 items-center justify-center rounded-full text-xs font-semibold tracking-wider",
              pressed
                ? `text-white ${FOCUS_RING_ACTIVE}`
                : `${INACTIVE_LABEL} ${FOCUS_RING_INACTIVE}`,
            ].join(" ")}
          >
            {isDrawer ? (
              <span className="truncate text-xs font-medium leading-none">{label === "EN" ? "English" : "Türkçe"}</span>
            ) : (
              <span>{label}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  /*
     The drawer copy sits on an opaque sheet inside the mobile menu, where a lens
     would have nothing behind it to bend — it stays a flat control.
  */
  return isDrawer ? (
    control
  ) : (
    <GlassSurface className="inline-flex rounded-full">
      {/* Beside the language group, not in it: it is not a language. The negative
          margin leaves the same 4px gap the buttons have between themselves. */}
      {withCommandMenu ? (
        <div className="-mr-0.5 py-1.5 pl-1.5">
          <CommandMenuTrigger
            iconSize={18}
            className={`flex size-9 items-center justify-center rounded-full outline-none transition-colors duration-200 focus-visible:ring-2 ${INACTIVE_LABEL} ${FOCUS_RING_INACTIVE}`}
          />
        </div>
      ) : null}
      {control}
    </GlassSurface>
  );
};
