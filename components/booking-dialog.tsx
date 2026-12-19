"use client";

import { getCalApi } from "@calcom/embed-react";
import { useTheme } from "next-themes";
import { useEffect, useId, useRef, useState } from "react";

import { useTranslation } from "@/components/language-provider";
import { SiteDialog } from "@/components/site-dialog";
import { CAL_BOOKING_URL, CAL_LINK, CAL_NAMESPACE } from "@/lib/cal";

type CalApi = Awaited<ReturnType<typeof getCalApi>>;
type CalTheme = "dark" | "light";

const EMBED_SCRIPT_URL = "https://app.cal.com/embed/embed.js";

/**
 * How long the calendar gets before the fallback shows. Only a blocked script
 * reports an error; a blocked iframe is silent, so time is the one signal left.
 */
const LOAD_TIMEOUT_MS = 12_000;

/**
 * The site's own theme rather than Cal's `auto`, which follows the OS and can
 * disagree with the switch in the header.
 */
const applyTheme = (cal: CalApi, theme: CalTheme) => {
  cal("ui", {
    theme,
    // Has to match the frame's own scheme, or the browser backs it with solid white.
    colorScheme: theme,
    hideEventTypeDetails: false,
    cssVarsPerTheme: {
      light: { "cal-brand": "#09090b" },
      dark: { "cal-brand": "#fafafa" },
    },
  });
};

/**
 * Cal's loader never retries a script that failed, so a retry has to clear it. One
 * that did run stays: it defines custom elements, which a page can only do once.
 */
const resetFailedScript = () => {
  if (customElements.get("cal-inline")) return;
  document.querySelector(`script[src="${EMBED_SCRIPT_URL}"]`)?.remove();
  Reflect.deleteProperty(window, "Cal");
};

/** Sent by the calendar when Escape is pressed inside it; missing from Cal's types. */
const ESCAPE_ACTION = "__escapeKeyPressed" as "__closeIframe";

const ExternalIcon = () => (
  <svg className="shrink-0" width={14} height={14} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M7 17L17 7M9 7h8v8"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const FOCUS_RING =
  "outline-none focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:focus-visible:ring-white/35";

const PILL = `inline-flex items-center gap-1.5 rounded-full border border-zinc-950/12 px-4 py-2 text-sm text-zinc-700 transition-colors hover:border-zinc-950/25 hover:text-zinc-950 dark:border-white/15 dark:text-white/75 dark:hover:border-white/30 dark:hover:text-white ${FOCUS_RING}`;

type Status = "loading" | "ready" | "failed";

export interface BookingDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * The 30-minute Cal.com event, inside the site. This module, and with it Cal's
 * script, cookie and iframe, is only reached by a click on a booking control.
 *
 * Cal's inline embed in our own dialog, not Cal's popup: the popup has no way out
 * when its script is blocked, and no link to the normal booking page. Here that
 * link is in the header the whole time.
 *
 * The calendar's own text follows the visitor's browser language. Cal reads only
 * the Accept-Language header and ignores every locale parameter, so the site can
 * translate everything around the calendar but not inside it.
 */
export const BookingDialog = ({ open, onClose }: BookingDialogProps) => {
  const { dict } = useTranslation();
  const { resolvedTheme } = useTheme();
  const copy = dict.booking;
  const theme: CalTheme = resolvedTheme === "dark" ? "dark" : "light";

  const titleId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const calRef = useRef<CalApi | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);

  // A loaded calendar ignores later theme changes, so it is reloaded instead, and
  // only once it is on screen again: a hidden iframe has no size to lay out in.
  const [embedTheme, setEmbedTheme] = useState(theme);
  if (open && embedTheme !== theme) {
    setEmbedTheme(theme);
    setStatus("loading");
  }

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const frameTitle = copy.frame_title;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let cancelled = false;
    let script: HTMLScriptElement | null = null;

    // Cal appends its iframe into this element; a fresh one per attempt keeps a
    // failed try from being mistaken for an embed that already exists.
    const mount = document.createElement("div");
    mount.style.colorScheme = embedTheme;
    host.append(mount);

    const onReady = () => {
      window.clearTimeout(timeout);
      mount.querySelector("iframe")?.setAttribute("title", frameTitle);
      setStatus("ready");
    };
    const onFailed = () => {
      window.clearTimeout(timeout);
      setStatus("failed");
    };
    // A key pressed inside another origin's iframe never reaches our dialog.
    const onEscape = () => onCloseRef.current();
    // `ready` can still arrive after this on a slow connection, and then wins.
    const timeout = window.setTimeout(onFailed, LOAD_TIMEOUT_MS);

    const pending = getCalApi({ namespace: CAL_NAMESPACE, embedJsUrl: EMBED_SCRIPT_URL });
    script = document.querySelector(`script[src="${EMBED_SCRIPT_URL}"]`);
    script?.addEventListener("error", onFailed);

    void pending.then((cal) => {
      if (cancelled) return;
      calRef.current = cal;
      cal("on", { action: "linkReady", callback: onReady });
      cal("on", { action: "linkFailed", callback: onFailed });
      cal("on", { action: ESCAPE_ACTION, callback: onEscape });
      cal("inline", {
        elementOrSelector: mount,
        calLink: CAL_LINK,
        config: { layout: "month_view", theme: embedTheme, "ui.color-scheme": embedTheme },
      });
      applyTheme(cal, embedTheme);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      script?.removeEventListener("error", onFailed);
      calRef.current?.("off", { action: "linkReady", callback: onReady });
      calRef.current?.("off", { action: "linkFailed", callback: onFailed });
      calRef.current?.("off", { action: ESCAPE_ACTION, callback: onEscape });
      calRef.current = null;
      mount.remove();
    };
  }, [attempt, embedTheme, frameTitle]);

  const retry = () => {
    resetFailedScript();
    setStatus("loading");
    setAttempt((current) => current + 1);
  };

  return (
    <SiteDialog
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      sheet
      className="h-[min(46rem,calc(100dvh-2rem))] w-[min(66rem,calc(100vw-2rem))] max-w-none max-h-none"
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center gap-1 border-b border-zinc-950/10 py-3 pl-5 pr-2 sm:gap-3 sm:pr-3 dark:border-white/12 max-sm:pt-[max(0.75rem,env(safe-area-inset-top))]">
          <h2
            id={titleId}
            className="min-w-0 flex-1 truncate font-nohemi text-xl font-bold tracking-tight"
          >
            {dict.contact.book_cta}
          </h2>
          <a
            href={CAL_BOOKING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-2 text-sm text-zinc-600 transition-colors hover:text-zinc-950 dark:text-white/70 dark:hover:text-white ${FOCUS_RING}`}
          >
            {copy.open_external}
            <ExternalIcon />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className={`flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-900/[0.06] hover:text-zinc-950 dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white ${FOCUS_RING}`}
          >
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth={1.75}
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="relative min-h-0 flex-1">
          <div
            ref={hostRef}
            // Kept in layout while hidden: Cal measures the box it is given.
            className={`h-full overflow-y-auto overscroll-contain sm:p-5 ${status === "ready" ? "" : "invisible"}`}
          />

          {status === "ready" ? null : (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              {status === "failed" ? (
                <>
                  <p className="font-nohemi text-2xl font-bold tracking-tight">
                    {copy.failed_title}
                  </p>
                  <p className="mt-2 max-w-sm text-base leading-relaxed text-zinc-600 dark:text-white/70">
                    {copy.failed_body}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <a
                      href={CAL_BOOKING_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 rounded-full border border-transparent bg-zinc-950 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 ${FOCUS_RING}`}
                    >
                      {copy.open_external}
                      <ExternalIcon />
                    </a>
                    <button type="button" onClick={retry} className={PILL}>
                      {copy.retry}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span
                    aria-hidden
                    className="size-6 rounded-full border-2 border-zinc-950/15 border-t-zinc-950/70 motion-safe:animate-spin dark:border-white/15 dark:border-t-white/80"
                  />
                  <p className="mt-4 text-sm text-zinc-600 dark:text-white/70">{copy.loading}</p>
                </>
              )}
            </div>
          )}

          <p role="status" className="sr-only">
            {!open
              ? null
              : status === "loading"
                ? copy.loading
                : status === "failed"
                  ? `${copy.failed_title}. ${copy.failed_body}`
                  : copy.ready}
          </p>
        </div>
      </div>
    </SiteDialog>
  );
};
