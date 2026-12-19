"use client";

import { GlassSurface } from "@/components/glass-surface";
import { useTranslation } from "@/components/language-provider";
import { useSiteActions } from "@/components/site-actions-provider";
import { useShortcutLabel } from "@/lib/use-shortcut-label";

const SearchIcon = ({ size }: { size: number }) => (
  <svg
    className="shrink-0"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden
  >
    <circle cx={11} cy={11} r={6.5} stroke="currentColor" strokeWidth={1.75} />
    <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
  </svg>
);

/**
 * The visible way into the command menu. `header` is the same glass capsule as the
 * language and theme switches; `mobile` is the bare icon beside the hamburger.
 */
export const CommandMenuTrigger = ({
  variant,
  className = "",
}: {
  variant: "header" | "mobile";
  className?: string;
}) => {
  const { dict } = useTranslation();
  const { openCommandMenu, preloadCommandMenu } = useSiteActions();
  const shortcut = useShortcutLabel();

  const isHeader = variant === "header";

  const button = (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={dict.command_menu.title}
      aria-keyshortcuts="Meta+K Control+K"
      title={dict.command_menu.title}
      onClick={openCommandMenu}
      onPointerEnter={preloadCommandMenu}
      onFocus={preloadCommandMenu}
      className={
        isHeader
          ? "flex h-12 min-w-12 items-center justify-center gap-2 rounded-full px-[15px] text-zinc-600 outline-none transition-colors hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:text-white/72 dark:hover:text-white dark:focus-visible:ring-white/30"
          : className
      }
    >
      <SearchIcon size={isHeader ? 18 : 22} />
      {isHeader ? (
        // Fixed width: the label is only known after hydration and must not shift the row.
        <kbd
          aria-hidden
          className="hidden w-10 whitespace-nowrap text-center font-sans text-xs font-medium xl:inline-block"
        >
          {shortcut}
        </kbd>
      ) : null}
    </button>
  );

  return isHeader ? (
    <GlassSurface className="inline-flex rounded-full">{button}</GlassSurface>
  ) : (
    button
  );
};
