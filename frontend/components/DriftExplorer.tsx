"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  Rows3,
  Search,
  X,
} from "lucide-react";
import type { DriftEvent, DriftStatus, Severity } from "@/lib/types";
import { listSummary, relativeTime } from "@/lib/format";
import {
  Section,
  SeverityBadge,
  StatusPill,
  severityDot,
  statusLabel,
} from "@/components/Badges";
import { EmptyState } from "@/components/States";

const SEVERITIES: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];
const STATUSES: DriftStatus[] = [
  "OPEN",
  "ACKNOWLEDGED",
  "REMEDIATION_REQUESTED",
  "RECONCILING",
  "RESOLVED",
  "ACCEPTED",
  "IGNORED",
  "SUPERSEDED",
];
const SEV_ORDER: Record<Severity, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  INFO: 4,
};

type SortKey = "severity" | "resource" | "detected" | "status" | "score";

/* Small dropdown for filter selection — outside click + Esc close. */
function FilterSelect({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: { value: string; label: React.ReactNode }[];
  selected: Set<string>;
  onToggle: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="sm:relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`btn ${selected.size ? "btn-on" : "btn-quiet"}`}
      >
        {label}
        {selected.size > 0 && (
          <span className="rounded bg-action px-1.5 text-[12px] font-medium text-white">
            {selected.size}
          </span>
        )}
        <ChevronDown size={12} className="text-faint" />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 min-w-[200px] sm:right-auto rounded-md border border-border-strong bg-elevated py-1 shadow-xl">
          {options.map((o) => (
            <button
              key={o.value}
              onClick={() => onToggle(o.value)}
              className="menu-item flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-muted transition-colors hover:bg-hover hover:text-text"
            >
              <span
                className={`flex h-3.5 w-3.5 items-center justify-center rounded-sm border text-[12px] ${
                  selected.has(o.value)
                    ? "border-action bg-action text-white"
                    : "border-border-strong"
                }`}
              >
                {selected.has(o.value) ? "✓" : ""}
              </span>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DriftExplorer({ items }: { items: DriftEvent[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [sevSel, setSevSel] = useState<Set<string>>(
    () => new Set(searchParams.get("severity")?.split(",") ?? []),
  );
  const [statusSel, setStatusSel] = useState<Set<string>>(
    () => new Set(searchParams.get("status")?.split(",") ?? []),
  );
  const [serviceSel, setServiceSel] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<SortKey>("detected");
  const [sortAsc, setSortAsc] = useState(false);
  const [dense, setDense] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);

  const services = useMemo(
    () => [...new Set(items.map((d) => d.aws_service))].sort(),
    [items],
  );

  // "/" focuses search — devtool convention.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = items.filter((d) => {
      if (sevSel.size && !sevSel.has(d.severity)) return false;
      if (statusSel.size && !statusSel.has(d.status)) return false;
      if (serviceSel.size && !serviceSel.has(d.aws_service)) return false;
      if (!q) return true;
      return [
        d.resource_address,
        d.resource_type,
        d.id,
        d.aws_service,
        d.environment,
        d.region,
        d.aws_account_id,
        listSummary(d),
        d.cloudtrail_attribution?.actor ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const dir = sortAsc ? 1 : -1;
    out = [...out].sort((a, b) => {
      switch (sortKey) {
        case "severity":
          return (SEV_ORDER[a.severity] - SEV_ORDER[b.severity]) * -dir;
        case "resource":
          return a.resource_address.localeCompare(b.resource_address) * dir;
        case "detected":
          return (
            (new Date(a.first_seen_at).getTime() -
              new Date(b.first_seen_at).getTime()) *
            dir
          );
        case "status":
          return a.status.localeCompare(b.status) * dir;
        case "score":
          return (a.risk_score - b.risk_score) * dir;
        default:
          return 0;
      }
    });
    return out;
  }, [items, query, sevSel, statusSel, serviceSel, sortKey, sortAsc]);

  const selected = rows.find((d) => d.id === selId) ?? null;
  const selIdx = rows.findIndex((d) => d.id === selId);

  const toggle = (
    set: Set<string>,
    v: string,
    apply: (s: Set<string>) => void,
  ) => {
    const n = new Set(set);
    n.has(v) ? n.delete(v) : n.add(v);
    apply(n);
  };

  const sort = (k: SortKey) => {
    if (sortKey === k) setSortAsc(!sortAsc);
    else {
      setSortKey(k);
      setSortAsc(false);
    }
  };

  const activeFilters =
    sevSel.size + statusSel.size + serviceSel.size + (query ? 1 : 0);

  const onRowKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        e.key === "ArrowDown"
          ? Math.min(selIdx + 1, rows.length - 1)
          : Math.max(selIdx - 1, 0);
      setSelId(rows[next]?.id ?? null);
    } else if (e.key === "Enter" && selected) {
      router.push(`/drifts/${selected.id}`);
    } else if (e.key === "Escape") {
      setSelId(null);
    }
  };

  const TH = ({
    label,
    k,
    className = "",
  }: {
    label: string;
    k?: SortKey;
    className?: string;
  }) => (
    <th className={className}>
      {k ? (
        <button
          onClick={() => sort(k)}
          className={`inline-flex items-center gap-1 transition-colors hover:text-text ${
            sortKey === k ? "text-text" : ""
          }`}
        >
          {label}
          <ArrowUpDown
            size={10}
            className={sortKey === k ? "text-accent" : ""}
          />
        </button>
      ) : (
        label
      )}
    </th>
  );

  // The inspector repeats these columns, so drop them to make room for it.
  // Change takes whatever width is left; Service waits for very wide screens.
  const fromXl = selected ? "md:hidden" : "md:max-xl:hidden";
  const from2xl = selected ? "hidden" : "max-2xl:hidden";

  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        {/* Filter bar — compact, chips appear when active */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-auto">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-faint"
            />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by resource, actor, region"
              aria-label="Filter drift events"
              className="h-[34px] w-full rounded-md border border-border bg-panel pl-9 pr-3 pointer-coarse:h-11 sm:w-[260px] text-[13px] text-text outline-none placeholder:text-faint focus:border-accent-border"
            />
          </div>
          <div className="relative flex gap-2">
            <FilterSelect
              label="Severity"
              selected={sevSel}
              onToggle={(v) => toggle(sevSel, v, setSevSel)}
              options={SEVERITIES.map((s) => ({
                value: s,
                label: (
                  <span className="flex items-center gap-2 capitalize">
                    <span
                      className={`h-2 w-2 rounded-full ${severityDot(s)}`}
                    />
                    {s.toLowerCase()}
                  </span>
                ),
              }))}
            />
            <FilterSelect
              label="Status"
              selected={statusSel}
              onToggle={(v) => toggle(statusSel, v, setStatusSel)}
              options={STATUSES.map((s) => ({
                value: s,
                label: statusLabel(s),
              }))}
            />
            {services.length > 1 && (
              <FilterSelect
                label="Service"
                selected={serviceSel}
                onToggle={(v) => toggle(serviceSel, v, setServiceSel)}
                options={services.map((s) => ({
                  value: s,
                  label: <span className="mono">{s}</span>,
                }))}
              />
            )}
          </div>

          {/* Column headers do the sorting on wider screens */}
          <label className="flex items-center gap-2 text-[13px] text-faint md:hidden">
            Sort
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="btn btn-quiet"
            >
              <option value="detected">Newest</option>
              <option value="score">Risk score</option>
              <option value="resource">Resource</option>
              <option value="status">Status</option>
            </select>
          </label>

          {activeFilters > 0 && (
            <button
              onClick={() => {
                setQuery("");
                setSevSel(new Set());
                setStatusSel(new Set());
                setServiceSel(new Set());
              }}
              className="btn text-muted hover:text-text"
            >
              <X size={14} /> Clear all
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="text-[13px] text-faint">
              {rows.length} of {items.length}
            </span>
            <button
              onClick={() => setDense(!dense)}
              title={dense ? "Comfortable rows" : "Dense rows"}
              aria-pressed={dense}
              className={`btn max-md:hidden ${dense ? "btn-on" : "btn-quiet"}`}
            >
              <Rows3 size={14} /> {dense ? "Dense" : "Comfortable"}
            </button>
          </div>
        </div>

        {/* Table */}
        <Section padded={false}>
          <div className="overflow-x-auto">
            <table
              className={`rtable ${dense ? "rtable-dense" : ""}`}
              onKeyDown={onRowKey}
              aria-label="Drift events"
            >
              <thead>
                <tr className="border-b border-border">
                  <TH label="Resource" k="resource" />
                  <TH label="Severity" k="severity" />
                  <TH label="Change" className={fromXl} />
                  <TH label="Service" className={from2xl} />
                  <TH label="Actor" className={fromXl} />
                  <TH label="Detected" k="detected" />
                  <TH label="Status" k="status" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((d) => {
                  const sel = d.id === selId;
                  const actor = d.cloudtrail_attribution?.actor;
                  return (
                    <tr
                      key={d.id}
                      onClick={() => setSelId(sel ? null : d.id)}
                      aria-selected={sel}
                      tabIndex={0}
                      onKeyDown={(e) =>
                        e.key === "Enter" && router.push(`/drifts/${d.id}`)
                      }
                      className={`cursor-pointer transition-colors ${
                        sel ? "bg-selected" : "hover:bg-hover"
                      }`}
                    >
                      <td className="md:max-w-[260px]">
                        <span className="mono text-[14px] font-medium text-text md:block md:truncate md:text-[13px]">
                          {d.resource_address}
                        </span>
                      </td>
                      <td data-label="Severity">
                        <SeverityBadge
                          severity={d.severity}
                          score={d.risk_score}
                        />
                      </td>
                      <td
                        data-label="Change"
                        className={`md:w-full md:max-w-0 ${fromXl}`}
                      >
                        <span className="text-[13px] text-muted md:block md:truncate">
                          {listSummary(d)}
                        </span>
                      </td>
                      <td data-label="Service" className={from2xl}>
                        <span className="mono text-[13px] text-muted">
                          {d.aws_service}
                        </span>
                      </td>
                      <td
                        data-label="Actor"
                        className={`${actor ? "" : "max-md:hidden"} ${fromXl}`}
                      >
                        <span className="mono text-[13px] text-muted md:block md:max-w-[140px] md:truncate">
                          {actor ? actor.split("/").pop() : "—"}
                        </span>
                      </td>
                      <td
                        data-label="Detected"
                        className="whitespace-nowrap text-[13px] text-faint"
                      >
                        {relativeTime(d.first_seen_at)}
                      </td>
                      <td data-label="Status">
                        <StatusPill status={d.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 && (
              <EmptyState
                icon={Search}
                title="No drift events match"
                hint="Try widening the filters or clearing the search."
              />
            )}
          </div>
        </Section>
        <p className="mt-3 text-[12px] text-faint max-lg:hidden">
          <kbd className="kbd">↑↓</kbd> move · <kbd className="kbd">↵</kbd> open
          · <kbd className="kbd">esc</kbd> deselect · click a row to inspect
        </p>
      </div>

      {/* ── Row inspector — rapid triage without navigation ── */}
      {selected && (
        <aside
          className="surface shrink-0 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:max-h-[75dvh] max-lg:overflow-y-auto max-lg:rounded-b-none max-lg:border-border-strong max-lg:bg-elevated max-lg:pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-[72px] lg:w-[320px]"
          aria-label="Drift inspector"
        >
          <div className="flex items-start justify-between border-b border-border px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <SeverityBadge
                  severity={selected.severity}
                  score={selected.risk_score}
                />
                <StatusPill status={selected.status} />
              </div>
              <p className="mono mt-1.5 text-[14px] [overflow-wrap:anywhere] font-medium text-text">
                {selected.resource_address}
              </p>
            </div>
            <button
              onClick={() => setSelId(null)}
              aria-label="Close inspector"
              className="-mr-1 shrink-0 rounded-md p-1.5 text-muted pointer-coarse:p-3 transition-colors hover:bg-hover hover:text-text"
            >
              <X size={14} />
            </button>
          </div>

          <div className="space-y-3.5 px-4 py-3.5 text-[13px]">
            <p className="leading-relaxed text-muted">
              {listSummary(selected)}
            </p>

            <dl className="space-y-2">
              <div className="flex justify-between gap-3">
                <dt className="text-faint">Environment</dt>
                <dd className="mono text-text">
                  {selected.environment} · {selected.region}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-faint">Detected</dt>
                <dd className="text-text">
                  {relativeTime(selected.first_seen_at)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-faint">Actor</dt>
                <dd className="mono text-text">
                  {selected.cloudtrail_attribution?.actor
                    ? selected.cloudtrail_attribution.actor
                    : "unknown"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-faint">Confidence</dt>
                <dd className="text-text">
                  {selected.cloudtrail_attribution?.confidence != null
                    ? `${Math.round(selected.cloudtrail_attribution.confidence * 100)}%`
                    : "—"}
                </dd>
              </div>
            </dl>

            {selected.risk_factors.length > 0 && (
              <div>
                <p className="mb-1.5 text-[12px] font-medium text-faint">
                  Risk signals
                </p>
                <ul className="space-y-1">
                  {selected.risk_factors.slice(0, 3).map((f) => (
                    <li
                      key={f.rule_id}
                      className="flex items-baseline gap-2 text-[12px] text-muted"
                    >
                      <span className="mono shrink-0 text-medium">
                        +{f.score}
                      </span>
                      <span className="leading-snug">{f.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Link
              href={`/drifts/${selected.id}`}
              className="btn btn-primary w-full"
            >
              Open investigation <ArrowUpRight size={12} />
            </Link>
          </div>
        </aside>
      )}
    </div>
  );
}
