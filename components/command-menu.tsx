"use client";

import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { useTranslation } from "@/components/language-provider";
import { SiteDialog } from "@/components/site-dialog";
import { matchesQuery } from "@/lib/command-search";
import { contactAddress } from "@/lib/contact-mailto";
import { goToSection } from "@/lib/go-to-section";
import { projectsHref } from "@/lib/projects";
import { RESUME_FILENAME, RESUME_PATH } from "@/lib/resume";
import { localePath, stripLocalePrefix } from "@/lib/site-metadata";
import { SITE_SOCIAL_LINKS } from "@/lib/social-links";
import { useAppPathname } from "@/lib/use-app-pathname";

/** Long enough to read, matching the copy button in the contact section. */
const COPY_RESET_MS = 2200;

const EMAIL_ADDRESS = contactAddress(
  SITE_SOCIAL_LINKS.find(({ id }) => id === "email")?.href ?? "",
);

/*
 * Words a visitor might type that the label does not contain. Both languages in
 * one list, so "tema" works on the English site and "theme" on the Turkish one.
 */
const KEYWORDS = {
  booking: "book call meeting calendar cal.com schedule randevu görüşme toplantı takvim ayır",
  email: "copy email mail address contact kopyala eposta e-posta adres iletişim",
  resume: "download cv resume pdf indir özgeçmiş",
  home: "home start ana sayfa başlangıç",
  projects: "projects work portfolio projeler işler",
  cv: "cv resume curriculum vitae özgeçmiş",
  language: "language english turkish türkçe ingilizce dil",
  theme: "theme appearance mode tema görünüm mod",
  light: "light açık aydınlık",
  dark: "dark night koyu karanlık gece",
  system: "system auto sistem otomatik",
} as const;

const SECTIONS = [
  { id: "why-hire", keywords: "why hire neden" },
  { id: "services", keywords: "services hizmetler" },
  { id: "projects", keywords: "projects projeler" },
  { id: "skillset", keywords: "skills stack technologies yetenekler teknolojiler" },
  { id: "work-experience", keywords: "experience jobs career iş deneyim kariyer" },
  { id: "github-graph", keywords: "github contributions commits katkılar" },
  { id: "contact", keywords: "contact form message talk iletişim mesaj" },
] as const;

const ICON_PATHS = {
  calendar: "M5 6.5h14v13H5zM8.5 4v4M15.5 4v4M5 11h14",
  copy: "M9 9h11v11H9zM5 15V6a2 2 0 012-2h9",
  check: "M5 12.5l4.5 4.5L19 7",
  download: "M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3M12 3v12m0 0l4-4m-4 4l-4-4",
  page: "M6 3.5h8l4 4v13H6zM14 3.5v4h4",
  section: "M9.5 4L7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16",
  language: "M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17",
  light:
    "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41",
  dark: "M21 13.03A8.04 8.04 0 0112.94 4a8 8 0 108.06 9.03z",
  system: "M5 4h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM8 21h8",
} as const;

const Icon = ({ name }: { name: keyof typeof ICON_PATHS }) => (
  <svg className="shrink-0" width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d={ICON_PATHS[name]}
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

type CopyStatus = "idle" | "copied" | "failed";

interface Command {
  id: string;
  label: string;
  /** Quiet text at the end of the row. */
  hint?: string;
  icon: keyof typeof ICON_PATHS;
  keywords?: string;
  /** Leaves the menu up, for commands whose feedback is shown in it. */
  keepOpen?: boolean;
  run: () => void;
}

interface CommandGroup {
  id: string;
  label: string;
  commands: Command[];
}

export interface CommandMenuProject {
  name: string;
  href: string;
}

export interface CommandMenuProps {
  projects: CommandMenuProject[];
  onClose: () => void;
  onBook: () => void;
}

const downloadResume = () => {
  const link = document.createElement("a");
  link.href = RESUME_PATH;
  link.download = RESUME_FILENAME;
  link.click();
};

/**
 * Search-first list of everything the site can do. An ARIA combobox: focus stays in
 * the field while the arrow keys move `aria-activedescendant` through the list.
 * Mounted only while open, so every visit starts from an empty search.
 */
export const CommandMenu = ({ projects, onClose, onBook }: CommandMenuProps) => {
  const { lang, dict } = useTranslation();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = useAppPathname();
  const copy = dict.command_menu;

  const baseId = useId();
  const titleId = `${baseId}-title`;
  const listId = `${baseId}-list`;

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");

  // On a touchscreen, focusing the field would raise the keyboard over half the list.
  const [focusRef] = useState(() =>
    window.matchMedia("(pointer: coarse)").matches ? undefined : inputRef,
  );

  useEffect(() => {
    if (copyStatus === "idle") return undefined;
    const timer = window.setTimeout(() => setCopyStatus("idle"), COPY_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const groups = useMemo<CommandGroup[]>(() => {
    const homeHref = localePath(lang);
    const isHome = pathname === homeHref;
    const otherLang = lang === "tr" ? "en" : "tr";

    const openSection = (id: string) => {
      if (!isHome) router.push(homeHref);
      goToSection(id);
    };

    const copyEmail = async () => {
      try {
        await navigator.clipboard.writeText(EMAIL_ADDRESS);
        setCopyStatus("copied");
      } catch {
        setCopyStatus("failed");
      }
    };

    const themeCommand = (id: "light" | "dark" | "system", label: string): Command => ({
      id: `theme-${id}`,
      label,
      hint: theme === id ? copy.active : undefined,
      icon: id,
      keywords: `${KEYWORDS.theme} ${KEYWORDS[id]}`,
      run: () => setTheme(id),
    });

    return [
      {
        id: "actions",
        label: copy.groups.actions,
        commands: [
          {
            id: "book",
            label: dict.contact.book_cta,
            icon: "calendar",
            keywords: KEYWORDS.booking,
            run: onBook,
          },
          {
            id: "copy-email",
            label:
              copyStatus === "copied"
                ? copy.copied
                : copyStatus === "failed"
                  ? copy.copy_failed
                  : copy.copy_email,
            hint: EMAIL_ADDRESS,
            icon: copyStatus === "copied" ? "check" : "copy",
            keywords: `${copy.copy_email} ${KEYWORDS.email}`,
            keepOpen: true,
            run: () => void copyEmail(),
          },
          {
            id: "download-cv",
            label: copy.download_cv,
            hint: "PDF",
            icon: "download",
            keywords: KEYWORDS.resume,
            run: downloadResume,
          },
        ],
      },
      {
        id: "pages",
        label: copy.groups.pages,
        commands: [
          {
            id: "page-home",
            label: dict.navigation.home,
            icon: "page",
            keywords: KEYWORDS.home,
            // Already there: a push to the same URL would do nothing visible.
            run: () => (isHome ? goToSection("hero") : router.push(homeHref)),
          },
          {
            id: "page-projects",
            label: dict.navigation.projects,
            icon: "page",
            keywords: KEYWORDS.projects,
            run: () => router.push(projectsHref(lang)),
          },
          {
            id: "page-cv",
            label: dict.cv.nav_label,
            icon: "page",
            keywords: KEYWORDS.cv,
            run: () => router.push(localePath(lang, "/cv")),
          },
          ...projects.map(
            ({ name, href }): Command => ({
              id: `page-${href}`,
              label: name,
              hint: copy.case_study,
              icon: "page",
              keywords: KEYWORDS.projects,
              run: () => router.push(href),
            }),
          ),
        ],
      },
      {
        id: "sections",
        label: copy.groups.sections,
        commands: SECTIONS.map(
          ({ id, keywords }): Command => ({
            id: `section-${id}`,
            label: copy.sections[id],
            icon: "section",
            keywords,
            run: () => openSection(id),
          }),
        ),
      },
      {
        id: "preferences",
        label: copy.groups.preferences,
        commands: [
          {
            id: "language",
            label: copy.switch_language,
            hint: copy.other_language,
            icon: "language",
            keywords: KEYWORDS.language,
            run: () => router.push(localePath(otherLang, stripLocalePrefix(pathname))),
          },
          themeCommand("light", copy.theme_light),
          themeCommand("dark", copy.theme_dark),
          themeCommand("system", copy.theme_system),
        ],
      },
    ];
  }, [copy, copyStatus, dict, lang, onBook, pathname, projects, router, setTheme, theme]);

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      commands: group.commands.filter(({ label, hint, keywords }) =>
        matchesQuery(`${label} ${hint ?? ""} ${keywords ?? ""}`, query),
      ),
    }))
    .filter(({ commands }) => commands.length > 0);

  const visible = visibleGroups.flatMap(({ commands }) => commands);
  const activeCommand = visible[activeIndex];
  const optionId = (command: Command) => `${baseId}-${command.id}`;

  const runCommand = (command: Command) => {
    if (command.keepOpen) {
      command.run();
      return;
    }
    // Close first, synchronously: the page has to be unlocked before a command can
    // scroll it, and the next dialog must not open on top of this one.
    flushSync(onClose);
    command.run();
  };

  const moveTo = (index: number) => {
    if (visible.length === 0) return;
    const next = (index + visible.length) % visible.length;
    setActiveIndex(next);
    const option = document.getElementById(optionId(visible[next]));
    // The first row brings its group heading back into view with it.
    if (next === 0) listRef.current?.scrollTo({ top: 0 });
    else option?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Enter and arrows belong to the input method while it is composing.
    if (event.nativeEvent.isComposing) return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        moveTo(activeIndex + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveTo(activeIndex - 1);
        break;
      case "Home":
        event.preventDefault();
        moveTo(0);
        break;
      case "End":
        event.preventDefault();
        moveTo(visible.length - 1);
        break;
      case "Enter":
        event.preventDefault();
        if (activeCommand && !event.repeat) runCommand(activeCommand);
        break;
    }
  };

  const announcement =
    copyStatus === "copied"
      ? copy.copied
      : copyStatus === "failed"
        ? `${copy.copy_failed}: ${EMAIL_ADDRESS}`
        : query.trim() === ""
          ? ""
          : visible.length === 0
            ? copy.empty.replace("{query}", () => query.trim())
            : visible.length === 1
              ? copy.results_one
              : copy.results.replace("{count}", String(visible.length));

  return (
    <SiteDialog
      open
      onClose={onClose}
      labelledBy={titleId}
      initialFocusRef={focusRef}
      className="w-[min(38rem,calc(100vw-2rem))] max-w-none [--dialog-top:1rem] sm:[--dialog-top:12dvh]"
    >
      <div className="flex max-h-[min(32rem,calc(100dvh-2rem))] sm:max-h-[min(32rem,76dvh)] flex-col">
        <h2 id={titleId} className="sr-only">
          {copy.title}
        </h2>

        <div className="flex shrink-0 items-center gap-3 border-b border-zinc-950/10 pl-5 pr-2 dark:border-white/12">
          <svg
            className="shrink-0 text-zinc-500 dark:text-white/55"
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden
          >
            <circle cx={11} cy={11} r={6.5} stroke="currentColor" strokeWidth={1.75} />
            <path
              d="M16 16l4.5 4.5"
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinecap="round"
            />
          </svg>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-autocomplete="list"
            aria-controls={listId}
            aria-activedescendant={activeCommand ? optionId(activeCommand) : undefined}
            aria-label={copy.placeholder}
            placeholder={copy.placeholder}
            value={query}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
              listRef.current?.scrollTo({ top: 0 });
            }}
            onKeyDown={onKeyDown}
            // 16px, the size below which iOS zooms the page on focus.
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-zinc-950 outline-none placeholder:text-zinc-500 dark:text-white dark:placeholder:text-white/50"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-600 outline-none transition-colors hover:bg-zinc-900/[0.06] hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/35"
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
        </div>

        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={copy.title}
          // A press on a row must not take focus from the field.
          onMouseDown={(event) => event.preventDefault()}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
        >
          {visibleGroups.map((group) => (
            <div key={group.id} role="group" aria-labelledby={`${baseId}-group-${group.id}`}>
              <div
                id={`${baseId}-group-${group.id}`}
                className="px-3 pb-1.5 pt-3 text-xs text-zinc-500 dark:text-white/50"
              >
                {group.label}
              </div>
              {group.commands.map((command) => {
                const isActive = command === activeCommand;
                return (
                  <div
                    key={command.id}
                    id={optionId(command)}
                    role="option"
                    aria-selected={isActive}
                    onClick={() => runCommand(command)}
                    onPointerMove={() => {
                      if (!isActive) setActiveIndex(visible.indexOf(command));
                    }}
                    // No colour easing: with the arrow keys held, a fading
                    // highlight trails two rows behind.
                    className={`flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-xl px-3 py-2 text-[15px] transition-none ${
                      isActive
                        ? "bg-zinc-900/[0.07] text-zinc-950 dark:bg-white/[0.12] dark:text-white"
                        : "text-zinc-700 dark:text-white/80"
                    }`}
                  >
                    <Icon name={command.icon} />
                    <span className="min-w-0 flex-1">{command.label}</span>
                    {command.hint ? (
                      <span className="truncate text-[13px] text-zinc-500 dark:text-white/55">
                        {command.hint}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {visible.length === 0 ? (
          <p className="break-words px-5 pb-8 pt-4 text-center text-[15px] text-zinc-600 dark:text-white/70">
            {copy.empty.replace("{query}", () => query.trim())}
          </p>
        ) : null}

        <div
          aria-hidden
          className="hidden shrink-0 items-center gap-4 border-t border-zinc-950/10 px-5 py-2.5 text-xs text-zinc-500 dark:border-white/12 dark:text-white/50 sm:pointer-fine:flex"
        >
          <span>↑↓ {copy.hint_move}</span>
          <span>↵ {copy.hint_run}</span>
          <span>esc {copy.hint_close}</span>
        </div>

        <p role="status" className="sr-only">
          {announcement}
        </p>
      </div>
    </SiteDialog>
  );
};
