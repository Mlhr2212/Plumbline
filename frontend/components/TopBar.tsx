"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, Search } from "lucide-react";
import { relativeTime } from "@/lib/format";
import type { Overview } from "@/lib/types";

const LABELS: Record<string, string> = {
  drifts: "Drift",
  timeline: "Timeline",
  scans: "Scans",
  reconciliations: "Reconciliations",
  infrastructure: "Infrastructure",
  settings: "Settings",
};

function scanTone(status: string | undefined) {
  if (status === "COMPLETED") return "text-healthy";
  if (status === "FAILED") return "text-critical";
  return "text-medium";
}

export default function TopBar({
  lastScan,
  onOpenPalette,
  onOpenMenu,
}: {
  lastScan: Overview["last_scan"];
  onOpenPalette: () => void;
  onOpenMenu: () => void;
}) {
  const pathname = usePathname();
  const segs = pathname.split("/").filter(Boolean);

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-nav/95 px-2 sm:px-4 lg:px-6 backdrop-blur-sm">
      <button
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-text lg:hidden"
      >
        <Menu size={20} />
      </button>

      {/* Breadcrumb */}
      <nav
        className="flex min-w-0 items-center gap-1 text-[13px] text-faint"
        aria-label="Breadcrumb"
      >
        <Link
          href="/"
          className={`transition-colors hover:text-text ${segs.length ? "hidden sm:inline" : ""}`}
        >
          PlumbLine
        </Link>
        {segs.map((s, i) => {
          const href = "/" + segs.slice(0, i + 1).join("/");
          const last = i === segs.length - 1;
          const label = LABELS[s] ?? (s.length > 12 ? s.slice(0, 8) : s);
          return (
            <span key={href} className="flex min-w-0 items-center gap-1">
              <ChevronRight
                size={13}
                className={`shrink-0 text-faint ${i === 0 ? "hidden sm:block" : ""}`}
              />
              {last ? (
                <span className="truncate text-text">{label}</span>
              ) : (
                <Link href={href} className="transition-colors hover:text-text">
                  {label}
                </Link>
              )}
            </span>
          );
        })}
      </nav>

      <div className="flex-1" />

      {/* Last scan status */}
      {lastScan && (
        <span className="hidden shrink-0 items-center gap-1.5 text-[13px] text-faint md:flex">
          <span className={scanTone(lastScan.status)}>
            last scan {lastScan.status.toLowerCase()}
          </span>
          <span>·</span>
          <span>{relativeTime(lastScan.completed_at)}</span>
        </span>
      )}

      {/* Search trigger — opens ⌘K palette */}
      <button
        onClick={onOpenPalette}
        className="btn btn-quiet shrink-0 pointer-coarse:min-w-11"
        aria-label="Search and commands (Cmd+K)"
      >
        <Search size={15} />
        <span className="hidden md:inline">Search or command</span>
        <kbd className="kbd hidden md:inline-flex">⌘K</kbd>
      </button>
    </header>
  );
}
