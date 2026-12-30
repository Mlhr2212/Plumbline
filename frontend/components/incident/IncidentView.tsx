"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  MousePointerClick,
} from "lucide-react";
import type {
  DependencySummary,
  DriftEvent,
  RemediationPreview,
  TimelineEvent,
} from "@/lib/types";
import { plainSummary, relativeTime } from "@/lib/format";
import { Section, SeverityBadge, StatusPill } from "@/components/Badges";
import CopyableValue from "@/components/CopyableValue";
import { useShell } from "@/components/AppShell";
import DriftReplay from "./DriftReplay";
import EvidencePanel from "./EvidencePanel";
import ResourceDiff from "./ResourceDiff";
import RiskBreakdown from "./RiskBreakdown";
import AttributionPanel from "./AttributionPanel";
import DependencyPanel from "./DependencyPanel";
import RemediationPanel from "./RemediationPanel";
import IncidentActions from "./IncidentActions";

export default function IncidentView({
  event,
  timeline,
  preview,
  deps,
  prevId,
  nextId,
  signedIn,
}: {
  event: DriftEvent;
  timeline: TimelineEvent[];
  preview: RemediationPreview | null;
  deps: DependencySummary | null;
  prevId: string | null;
  nextId: string | null;
  signedIn: boolean;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [remOpen, setRemOpen] = useState(false);
  const { focusMode, setFocusMode } = useShell();
  const selectedEvent = selectedIdx != null ? timeline[selectedIdx] : null;
  const evidence = selectedEvent && (
    <Section
      title="Selected evidence"
      action={
        <button
          onClick={() => setSelectedIdx(null)}
          className="text-[13px] text-muted transition-colors hover:text-text"
        >
          Clear
        </button>
      }
    >
      <EvidencePanel event={selectedEvent} />
    </Section>
  );

  return (
    <div className="space-y-4">
      {/* ── Incident header ─────────────────────────────────── */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 basis-[min(100%,420px)]">
          <div className="flex flex-wrap items-center gap-2.5">
            <SeverityBadge severity={event.severity} score={event.risk_score} />
            <StatusPill status={event.status} />
            <span className="mono text-[12px] text-faint max-sm:hidden">
              DRIFT-{event.id.slice(0, 8)}
            </span>
            {/* quick switcher */}
            <span className="flex items-center gap-0.5 max-sm:ml-auto">
              <Link
                href={prevId ? `/drifts/${prevId}` : "#"}
                aria-disabled={!prevId}
                title="Newer incident"
                className={`rounded-md p-1.5 transition-colors pointer-coarse:p-3 ${
                  prevId
                    ? "text-muted hover:bg-hover hover:text-text"
                    : "pointer-events-none text-border-strong"
                }`}
              >
                <ChevronLeft size={14} />
              </Link>
              <Link
                href={nextId ? `/drifts/${nextId}` : "#"}
                aria-disabled={!nextId}
                title="Older incident"
                className={`rounded-md p-1.5 transition-colors pointer-coarse:p-3 ${
                  nextId
                    ? "text-muted hover:bg-hover hover:text-text"
                    : "pointer-events-none text-border-strong"
                }`}
              >
                <ChevronRight size={14} />
              </Link>
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-1">
            <h1 className="mono text-[20px] leading-tight [overflow-wrap:anywhere] sm:text-[24px] font-semibold tracking-tight text-text">
              {event.resource_address}
            </h1>
            <CopyableValue
              value={event.resource_address}
              display=""
              className="[&>span:first-child]:hidden"
            />
          </div>
          <p className="mt-1.5 text-[13px] text-faint">
            <span className="mono">{event.environment}</span> ·{" "}
            <span className="mono">{event.region || "—"}</span> · acct{" "}
            <span className="mono">{event.aws_account_id}</span> · detected{" "}
            {relativeTime(event.first_seen_at)} · confirmed by{" "}
            {event.scan_count} scan{event.scan_count === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          <button
            onClick={() => setFocusMode(!focusMode)}
            title="Focus mode — hide navigation (esc to exit)"
            aria-pressed={focusMode}
            className={`btn max-lg:hidden ${focusMode ? "btn-on" : "btn-quiet"}`}
          >
            <Crosshair size={13} /> Focus
          </button>
          <IncidentActions
            driftId={event.id}
            status={event.status}
            signedIn={signedIn}
            onOpenRemediation={() => setRemOpen(true)}
          />
        </div>
      </div>

      {/* ── Plain-English statement ─────────────────────────── */}
      <p className="max-w-[75ch] text-[16px] leading-relaxed text-text">
        {plainSummary(event)}
      </p>

      {/* ── Investigation workspace ─────────────────────────── */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left: replay + diff + risk */}
        <div className="min-w-0 space-y-4">
          <Section title="Drift replay">
            <DriftReplay
              events={timeline}
              selectedIdx={selectedIdx}
              onSelect={setSelectedIdx}
            />
          </Section>

          {/* One column: keep the evidence next to the event that was tapped */}
          {evidence && <div className="xl:hidden">{evidence}</div>}

          <Section title="What changed">
            <ResourceDiff
              diffs={event.attribute_diffs}
              resourceType={event.resource_type}
            />
          </Section>

          <RiskBreakdown
            score={event.risk_score}
            severity={event.severity}
            factors={event.risk_factors}
          />
        </div>

        {/* Right rail — context inspector */}
        <div className="min-w-0 space-y-4">
          <div className="max-xl:hidden">
            {evidence ?? (
              <div className="rounded-lg border border-dashed border-border-strong p-4 text-[13px] leading-relaxed text-faint">
                <MousePointerClick size={15} className="mb-1.5" />
                Select an event in Drift Replay to inspect its evidence here.
              </div>
            )}
          </div>

          <Section title="Attribution">
            <AttributionPanel attribution={event.cloudtrail_attribution} />
          </Section>

          {deps && (
            <Section title="Known dependencies">
              <DependencyPanel deps={deps} />
            </Section>
          )}

          {preview && (
            <Section title="Remediation">
              <button
                onClick={() => setRemOpen(true)}
                className="w-full text-left"
              >
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-faint">Risk after reconcile</span>
                  <span className="font-medium text-healthy">
                    {preview.risk_after.toLowerCase()}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[13px]">
                  <span className="text-faint">Terraform action</span>
                  <span className="mono text-text">
                    {preview.terraform_actions.join(", ") || "—"}
                  </span>
                </div>
                <span className="mt-2.5 block text-center text-[13px] font-medium text-accent">
                  Open preview →
                </span>
              </button>
            </Section>
          )}
        </div>
      </div>

      {/* Focus-mode exit affordance */}
      {focusMode && (
        <button
          onClick={() => setFocusMode(false)}
          className="btn btn-quiet fixed bottom-4 left-1/2 z-30 -translate-x-1/2 shadow-xl"
        >
          Exit focus · esc
        </button>
      )}

      {remOpen && preview && (
        <RemediationPanel
          drift={event}
          preview={preview}
          signedIn={signedIn}
          onClose={() => setRemOpen(false)}
        />
      )}
    </div>
  );
}
