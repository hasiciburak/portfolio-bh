"use client";

import { GlassSurface } from "@/components/glass-surface";
import { useTranslation } from "@/components/language-provider";
import { useSiteActions } from "@/components/site-actions-provider";
import { CAL_BOOKING_URL } from "@/lib/cal";

const CalendarIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden
  >
    <rect
      x={4}
      y={5}
      width={16}
      height={16}
      rx={2}
      stroke="currentColor"
      strokeWidth={1.75}
    />
    <path
      d="M8 3.5v3M16 3.5v3M4 10h16"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Opens the 30-minute Cal.com event in the site's booking dialog, and keeps a real
 * URL underneath so a visitor without JS still lands on the booking page.
 *
 * Nothing from Cal.com loads before the click: its script sets a Cloudflare cookie
 * the moment it arrives, which Lighthouse scored against the whole site for a
 * button most visitors never reach. Hover and focus only fetch our own dialog code.
 */
export const BookCallButton = () => {
  const { dict } = useTranslation();
  const { openBooking, preloadBooking } = useSiteActions();
  const copy = dict.contact;

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    // "Open in a new tab" still means the booking page itself.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openBooking();
  };

  return (
    <div className="mt-8">
      <p className="text-sm text-zinc-500 dark:text-white/50">{copy.book_label}</p>

      {/*
        The same quiet glass capsule as the hero's secondary CTA — this is the
        secondary action of the contact panel, under the form. The capsule owns
        the fill and rim; the anchor stays the click target and the no-JS link.
      */}
      <GlassSurface tone="quiet" className="mt-3 rounded-full">
        <a
          href={CAL_BOOKING_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-haspopup="dialog"
          onPointerEnter={preloadBooking}
          onFocus={preloadBooking}
          onClick={handleClick}
          className="group/book inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] text-zinc-800 outline-none transition-colors hover:bg-white/30 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:text-white/80 dark:hover:bg-white/[0.08] dark:hover:text-white dark:focus-visible:ring-white/35"
        >
          <CalendarIcon className="shrink-0 text-zinc-500 transition-colors group-hover/book:text-zinc-800 dark:text-white/55 dark:group-hover/book:text-white" />
          {copy.book_cta}
        </a>
      </GlassSurface>
    </div>
  );
};
