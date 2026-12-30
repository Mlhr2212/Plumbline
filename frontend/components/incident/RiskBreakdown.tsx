"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { RiskFactor, Severity } from "@/lib/types";
import { severityText } from "@/components/Badges";

/** Explainable risk — click the score to see exactly how it was computed. */
export default function RiskBreakdown({
  score,
  severity,
  factors,
}: {
  score: number;
  severity: Severity;
  factors: RiskFactor[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="surface flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left transition-colors hover:border-border-strong"
      >
        <span className="text-[14px] font-semibold text-text">Risk score</span>
        <span
          className={`text-[20px] font-semibold tabular-nums ${severityText(severity)}`}
        >
          {score}
        </span>
        <span className="text-[12px] text-faint">/ 100</span>
        <span
          className={`ml-1 capitalize ${severityText(severity)} text-[13px] font-medium`}
        >
          {severity.toLowerCase()}
        </span>
        <span className="ml-auto flex items-center gap-1.5 text-[12px] text-faint">
          {open
            ? "Hide breakdown"
            : `How it's calculated · ${factors.length} signals`}
          <ChevronDown
            size={13}
            className={`transition-transform ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {open && (
        <div className="surface mt-2 px-4 py-3">
          <ul className="space-y-2">
            {factors.map((f) => (
              <li
                key={f.rule_id}
                className="flex flex-wrap items-baseline gap-x-3"
              >
                <span className="mono w-10 shrink-0 text-right text-[13px] font-medium tabular-nums text-medium">
                  +{f.score}
                </span>
                <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-text">
                  {f.message}
                </span>
                <span className="mono text-[12px] text-faint max-sm:ml-[52px] max-sm:w-full">
                  {f.rule_id}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-border pt-2.5 text-[12px] leading-relaxed text-faint">
            Deterministic rules, not ML — every point above comes from a named
            rule evaluated against the diff and resource type.
          </p>
        </div>
      )}
    </div>
  );
}
