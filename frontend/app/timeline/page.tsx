import Link from "next/link";
import {
  CheckCircle2,
  Radar,
  ScanLine,
  AlertTriangle,
  GitPullRequest,
} from "lucide-react";
import { api } from "@/lib/api";
import { relativeTime, shortTime } from "@/lib/format";
import { Section, severityDot } from "@/components/Badges";
import { EmptyState, ErrorState } from "@/components/States";
import PageHeader from "@/components/PageHeader";
import type { DriftEvent, Scan, Severity } from "@/lib/types";

export const dynamic = "force-dynamic";

interface FeedItem {
  ts: string;
  kind: "drift" | "resolved" | "scan" | "scan_failed";
  title: string;
  detail: string;
  href: string;
  severity?: Severity;
}

function buildFeed(drifts: DriftEvent[], scans: Scan[]): FeedItem[] {
  const items: FeedItem[] = [];
  for (const d of drifts) {
    items.push({
      ts: d.first_seen_at,
      kind: "drift",
      title: `Drift detected — ${d.resource_address}`,
      detail: `${d.severity.toLowerCase()} · ${d.environment}/${d.region}`,
      href: `/drifts/${d.id}`,
      severity: d.severity,
    });
    if (d.resolved_at) {
      items.push({
        ts: d.resolved_at,
        kind: "resolved",
        title: `Drift resolved — ${d.resource_address}`,
        detail: "Terraform desired state restored",
        href: `/drifts/${d.id}`,
      });
    }
  }
  for (const s of scans) {
    items.push({
      ts: s.completed_at ?? s.started_at,
      kind: s.status === "FAILED" ? "scan_failed" : "scan",
      title:
        s.status === "FAILED"
          ? `Scan failed — ${s.id.slice(0, 8)}`
          : `Scan completed — ${s.drift_detected} drift detected`,
      detail: `${s.environment} · commit ${s.commit_sha.slice(0, 7)} · tf ${s.terraform_version ?? "?"}`,
      href: `/scans/${s.id}`,
    });
  }
  return items.sort(
    (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime(),
  );
}

const KIND_ICON = {
  drift: Radar,
  resolved: CheckCircle2,
  scan: ScanLine,
  scan_failed: AlertTriangle,
  pr: GitPullRequest,
};

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const fmt = (x: Date) => x.toDateString();
  if (fmt(d) === fmt(today)) return "Today";
  if (fmt(d) === fmt(yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

export default async function TimelinePage() {
  const [drifts, scans] = await Promise.all([
    api.drifts({ limit: "100" }).catch(() => null),
    api.scans().catch(() => null),
  ]);
  if (!drifts || !scans) {
    return <ErrorState detail="Couldn't load the event feed." />;
  }

  const feed = buildFeed(drifts.items, scans.items);
  let lastDay = "";

  return (
    <div className="space-y-4">
      <PageHeader
        title="Timeline"
        description="Infrastructure events across all drift and scans"
      />

      {feed.length === 0 ? (
        <Section>
          <EmptyState
            title="No infrastructure events yet"
            hint="Scans and drift detections appear here as they happen."
          />
        </Section>
      ) : (
        <div>
          {feed.map((f, i) => {
            const day = dayLabel(f.ts);
            const header =
              day !== lastDay ? (
                <h2 className="pb-2 pt-5 text-[14px] font-semibold text-text">
                  {day}
                </h2>
              ) : null;
            lastDay = day;
            const Icon = KIND_ICON[f.kind];
            return (
              <div key={i}>
                {header}
                <Link
                  href={f.href}
                  className="group flex items-center gap-3 border-b border-border px-2 py-3 transition-colors hover:bg-hover"
                >
                  {f.severity ? (
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${severityDot(f.severity)}`}
                      aria-hidden
                    />
                  ) : (
                    <Icon
                      size={13}
                      className={`shrink-0 ${
                        f.kind === "resolved"
                          ? "text-resolved"
                          : f.kind === "scan_failed"
                            ? "text-critical"
                            : "text-faint"
                      }`}
                    />
                  )}
                  <span className="flex min-w-0 flex-1 flex-col gap-x-4 md:flex-row md:items-baseline md:justify-between">
                    <span className="text-[14px] text-text [overflow-wrap:anywhere]">
                      {f.title}
                    </span>
                    <span className="text-[13px] text-faint">{f.detail}</span>
                  </span>
                  <span
                    className="w-[70px] shrink-0 text-right text-[12px] text-faint"
                    title={shortTime(f.ts)}
                  >
                    {relativeTime(f.ts)}
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
