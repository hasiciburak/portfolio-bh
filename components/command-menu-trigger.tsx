"use client";

import { useTranslation } from "@/components/language-provider";
import { useSiteActions } from "@/components/site-actions-provider";
import { useShortcutLabel } from "@/lib/use-shortcut-label";

/**
 * The visible way into the command menu. Only the button: it always sits inside a
 * capsule it shares with other header controls, and takes its size and colours from
 * them through `className`.
 */
export const CommandMenuTrigger = ({
  iconSize,
  className,
}: {
  iconSize: number;
  className: string;
}) => {
  const { dict } = useTranslation();
  const { openCommandMenu, preloadCommandMenu } = useSiteActions();
  const shortcut = useShortcutLabel();
  const { title } = dict.command_menu;

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={title}
      aria-keyshortcuts="Meta+K Control+K"
      title={shortcut ? `${title} (${shortcut})` : title}
      onClick={openCommandMenu}
      onPointerEnter={preloadCommandMenu}
      onFocus={preloadCommandMenu}
      className={className}
    >
      <svg
        className="shrink-0"
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
      >
        <circle cx={11} cy={11} r={6.5} stroke="currentColor" strokeWidth={1.75} />
        <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
      </svg>
    </button>
  );
};
