"use client";

import { useMemo, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { WorkingProject } from "@/lib/working-projects";
import WorkingProjects from "./WorkingProjects";
import FlairButton from "./FlairButton";
import { ArrowIcon } from "./Icons";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export default function ProjectsPager({
  projects,
  pageSize = 4,
}: {
  projects: WorkingProject[];
  pageSize?: number;
}) {
  const size = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(projects.length / size));
  const [page, setPage] = useState(0);

  const safePage = Math.min(page, totalPages - 1);
  const slice = useMemo(() => {
    const start = safePage * size;
    return projects.slice(start, start + size);
  }, [safePage, projects, size]);

  const go = (next: number) => {
    setPage(next);
    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
  };

  if (!projects.length) return null;

  return (
    <div>
      <WorkingProjects projects={slice} startIndex={safePage * size} />

      {totalPages > 1 ? (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
          <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
            Page {safePage + 1} / {totalPages}
            <span className="mx-2 opacity-40">·</span>
            {projects.length} projects
          </p>

          <div className="flex items-center gap-2">
            <FlairButton
              type="button"
              variant="ghost"
              className="px-4 py-2 disabled:pointer-events-none disabled:opacity-40"
              disabled={safePage <= 0}
              onClick={() => go(Math.max(0, safePage - 1))}
              aria-label="Previous projects page"
            >
              <ArrowIcon
                width={15}
                height={15}
                className="rotate-180"
              />
              Prev
            </FlairButton>
            <FlairButton
              type="button"
              variant="ghost"
              className="px-4 py-2 disabled:pointer-events-none disabled:opacity-40"
              disabled={safePage >= totalPages - 1}
              onClick={() => go(Math.min(totalPages - 1, safePage + 1))}
              aria-label="Next projects page"
            >
              Next
              <ArrowIcon width={15} height={15} />
            </FlairButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
