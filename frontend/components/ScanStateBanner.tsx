import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleHelp,
  TriangleAlert,
} from "lucide-react";
import { relativeTime } from "@/lib/format";
import type { ScanState } from "@/lib/scan-state";

/** Headline for the overview: what the latest scans do and don't prove. */
export default function ScanStateBanner({
  state,
  activeCount,
}: {
  state: ScanState;
  activeCount: number;
}) {
  if (state.kind === "verified") {
    if (activeCount > 0) return null; // the incident itself is the headline
    const { latest, driftedResources: n } = state;
    const dismissed = n > 0;
    return (
      <Banner
        tone="healthy"
        title={
          dismissed
            ? "No drift needs attention"
            : "Infrastructure matches your Terraform configuration"
        }
        detail={
          dismissed
            ? `Last scan ${relativeTime(latest.completed_at)}. ${n} drifted ${n === 1 ? "resource has" : "resources have"} already been handled, for example accepted or ignored.`
            : `Last scan ${relativeTime(latest.completed_at)} found no drift.`
        }
      />
    );
  }

  if (state.kind === "failed") {
    const { failed, lastGood } = state;
    const where = failed.environment ? ` for ${failed.environment}` : "";
    return (
      <Banner
        tone="critical"
        title={
          lastGood || !failed.environment
            ? `The last scan${where} failed`
            : `No scan${where} has succeeded yet`
        }
        detail={[
          failed.error ? sentence(failed.error) : null,
          lastGood
            ? `The last successful scan was ${relativeTime(lastGood.completed_at)}, so newer drift would not show here.`
            : "PlumbLine can't tell whether your infrastructure matches Terraform.",
        ]
          .filter(Boolean)
          .join(" ")}
        action={{ label: "View failed scan", href: `/scans/${failed.id}` }}
      />
    );
  }

  if (state.kind === "unfinished") {
    return (
      <Banner
        tone="unknown"
        title={`Waiting for the first scan of ${state.scan.environment} to finish`}
        detail="Drift status is unknown until it does."
        action={{ label: "View scan", href: `/scans/${state.scan.id}` }}
      />
    );
  }

  return state.kind === "never" ? (
    <Banner
      tone="unknown"
      title="Drift status unknown: no scans yet"
      detail="Run scripts/local_scan.sh or the PlumbLine Drift Scan workflow to compare your infrastructure with Terraform."
    />
  ) : (
    <Banner
      tone="unknown"
      title="Drift status unknown: scan history didn't load"
      detail="Refresh to try again."
    />
  );
}

function sentence(s: string) {
  const t = s.trim();
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}`;
}

const TONES = {
  healthy: {
    icon: CheckCircle2,
    box: "border-healthy/25 bg-healthy/5",
    text: "text-healthy",
  },
  critical: {
    icon: TriangleAlert,
    box: "border-critical/30 bg-critical/5",
    text: "text-critical",
  },
  unknown: {
    icon: CircleHelp,
    box: "border-border-strong bg-panel",
    text: "text-muted",
  },
};

function Banner({
  tone,
  title,
  detail,
  action,
}: {
  tone: keyof typeof TONES;
  title: string;
  detail: string;
  action?: { label: string; href: string };
}) {
  const { icon: Icon, box, text } = TONES[tone];
  return (
    <div
      className={`flex flex-wrap items-center gap-3 rounded-[10px] border px-4 py-3.5 ${box}`}
    >
      <Icon size={20} className={`shrink-0 ${text}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-text">{title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
          {detail}
        </p>
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-accent hover:underline"
        >
          {action.label} <ArrowRight size={13} />
        </Link>
      )}
    </div>
  );
}
