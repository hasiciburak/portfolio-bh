"use client";

import Link from "next/link";
import { useState } from "react";

import { ProjectHoverPreview } from "@/components/project-hover-preview";
import { TechIcon } from "@/components/tech-chip";
import { useTranslation } from "@/components/language-provider";
import type { ProjectListItem } from "@/lib/project-content";
import { SECTION_EYEBROW } from "@/lib/section-eyebrow";
import { SKILL_ICON_COMPONENTS } from "@/lib/skillset-icons";

export type { ProjectListItem };

const GithubIcon = SKILL_ICON_COMPONENTS.github;
const AppleIcon = SKILL_ICON_COMPONENTS.apple;

/**
 * `page` is the projects index, where this block is the whole route: its title is
 * the page's `h1` and the header reads from the left like a document.
 *
 * `home` is an excerpt of the same list further down a longer page. The title
 * drops to `h2` — the hero already owns the `h1` there — and the header centres
 * to match every other home section.
 */
export type ProjectsSectionVariant = "page" | "home";

const ProjectsSection = ({
  projects,
  variant = "page",
  allProjectsHref,
}: {
  projects: ProjectListItem[];
  variant?: ProjectsSectionVariant;
  /** Renders the "all projects" link. Home only — on the index it would self-link. */
  allProjectsHref?: string;
}) => {
  const { dict } = useTranslation();
  const copy = dict.projects;
  const isHome = variant === "home";
  const Heading = isHome ? "h2" : "h1";
  const RowHeading = isHome ? "h3" : "h2";

  /*
   * One preview element for the whole list rather than one per row: only ever a
   * single row is hovered, and a per-row element would mount a portal per project.
   *
   * `shownId` lags `hoveredId` on the way out — it keeps the last project's images
   * mounted so the preview can fade out. Clearing both at once unmounted the
   * element mid-tween and the exit never played.
   */
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);
  const [slide, setSlide] = useState(0);
  const shown = projects.find((project) => project.id === shownId);

  return (
    <section
      id="projects"
      className={`isolate w-full scroll-mt-24 font-sans text-zinc-950 dark:text-white${
        isHome ? " bg-zinc-50 dark:bg-zinc-950" : ""
      }`}
      aria-labelledby="projects-heading"
    >
      <ProjectHoverPreview
        images={shown?.gallery}
        index={slide}
        active={hoveredId !== null}
      />

      <div className="mx-auto w-full max-w-5xl px-4 py-16 sm:py-20 lg:py-28">
        <header
          className={
            isHome
              ? "mx-auto mb-8 max-w-2xl text-center sm:mb-10"
              : "mb-8 max-w-2xl sm:mb-10"
          }
        >
          <p className={SECTION_EYEBROW}>{copy.eyebrow}</p>
          <Heading
            id="projects-heading"
            className="mt-2 font-nohemi text-[40px] font-bold leading-[1.2] tracking-tight text-zinc-950 dark:text-white sm:text-5xl lg:text-[48px]"
          >
            {copy.title}
          </Heading>
          <p className="mt-4 text-base leading-relaxed text-zinc-600 dark:text-white/70 sm:text-lg">
            {copy.subtitle}
          </p>
        </header>

        <ul className="border-t border-zinc-200/95 dark:border-white/12">
          {projects.map((project) => (
            /* `group` drives the hover treatment; the row is one link via the
               stretched `after` overlay on the title. */
            <li
              key={project.id}
              className="group relative border-b border-zinc-200/95 dark:border-white/12"
              onPointerEnter={(event) => {
                // Touch reports a pointerenter on tap; the preview is for pointers
                // that hover, and `ProjectHoverPreview` gates on width besides.
                if (event.pointerType === "touch") return;
                setHoveredId(project.id);
                setShownId(project.id);
              }}
              onPointerMove={(event) => {
                if (event.pointerType === "touch") return;

                /*
                 * Sweeping the row left to right scrubs the case study's gallery,
                 * so one pass across a project is a pass through its screenshots.
                 *
                 * The rect is read per move rather than cached on enter: the row
                 * travels under a stationary pointer whenever the page scrolls,
                 * and a cached rect would map the cursor to the wrong slide.
                 * Pointer moves are coalesced to a frame, so this is one read per
                 * frame at most.
                 */
                const { left, width } =
                  event.currentTarget.getBoundingClientRect();
                const count = project.gallery.length;
                if (count < 2 || width === 0) return;

                const ratio = (event.clientX - left) / width;
                setSlide(
                  Math.min(count - 1, Math.max(0, Math.floor(ratio * count))),
                );
              }}
              onPointerLeave={() => setHoveredId(null)}
            >
              <div className="-mx-4 rounded-2xl px-4 py-6 transition-colors group-hover:bg-zinc-950/[0.025] dark:group-hover:bg-white/[0.035] sm:py-7">
                <div className="flex items-baseline justify-between gap-4">
                  {/* One level under whatever the section's own title is. */}
                  <RowHeading className="font-nohemi text-xl font-bold leading-[1.25] text-zinc-950 dark:text-white sm:text-2xl">
                    <Link
                      href={project.detailHref}
                      className="rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:focus-visible:ring-white/35"
                    >
                      {project.name}
                      <span className="sr-only"> — {copy.details}</span>
                      {/* Drawn, not typed: Nohemi has no "→", so a fallback font drew a tiny one. */}
                      <svg
                        aria-hidden
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="ml-2 inline-block size-[0.85em] align-[-0.08em] text-zinc-400 transition-transform duration-300 group-hover:translate-x-1 dark:text-white/40"
                      >
                        <path d="M4 12h16M13 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </RowHeading>
                  <p className="shrink-0 text-sm font-medium tabular-nums text-zinc-500 dark:text-white/45">
                    {project.year}
                  </p>
                </div>

                <p className="mt-2 max-w-2xl text-[15px] leading-[1.55] text-zinc-600 dark:text-white/65">
                  {project.summary}
                </p>

                <div className="mt-4 flex items-center justify-between gap-4">
                  <ul className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    {project.tech.map((tech) => (
                      <TechIcon key={tech.name} tech={tech} />
                    ))}
                  </ul>

                  {/* Sits above the stretched overlay so these stay separately clickable. */}
                  <div className="relative z-10 flex shrink-0 items-center gap-1">
                    {project.appStoreUrl ? (
                      <a
                        href={project.appStoreUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${copy.view_app_store} — ${project.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 outline-none transition-colors hover:bg-zinc-950/5 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/35"
                      >
                        <AppleIcon size={18} className="shrink-0" aria-hidden />
                      </a>
                    ) : null}
                    {project.repoUrl ? (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${copy.view_source} — ${project.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 outline-none transition-colors hover:bg-zinc-950/5 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/35"
                      >
                        <GithubIcon size={18} className="shrink-0" aria-hidden />
                      </a>
                    ) : null}
                    {project.liveUrl ? (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${copy.view_live} — ${project.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-base text-zinc-500 outline-none transition-colors hover:bg-zinc-950/5 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/35"
                      >
                        <svg
                          aria-hidden
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2.25}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-[18px] shrink-0"
                        >
                          <path d="M6 18 18 6M8 6h10v10" />
                        </svg>
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {allProjectsHref ? (
          <div className="mt-8 flex justify-center sm:mt-10">
            <Link
              href={allProjectsHref}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-950/12 px-4 py-2 text-sm text-zinc-700 outline-none transition-colors hover:border-zinc-950/25 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-950/25 dark:border-white/15 dark:text-white/75 dark:hover:border-white/30 dark:hover:text-white dark:focus-visible:ring-white/35"
            >
              {copy.view_all}
              <span aria-hidden>&rarr;</span>
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default ProjectsSection;
