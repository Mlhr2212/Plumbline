import Link from "next/link";
import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import { relativeTime, shortTime } from "@/lib/format";
import { Section, SeverityBadge, StatusPill } from "@/components/Badges";
import CopyableValue from "@/components/CopyableValue";
import { EmptyState } from "@/components/States";

export const dynamic = "force-dynamic";

export default async function ScanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [scan, drifts] = await Promise.all([
    api.scan(id).catch(() => null),
    api.drifts({ limit: "100" }).catch(() => null),
  ]);
  if (!scan) notFound();

  const produced = (drifts?.items ?? []).filter((d) => d.scan_id === id);
  const dur = scan.completed_at
    ? `${((new Date(scan.completed_at).getTime() - new Date(scan.started_at).getTime()) / 1000).toFixed(1)}s`
    : "—";

  const fields: [string, React.ReactNode][] = [
    [
      "Status",
      <span
        key="s"
        className={
          scan.status === "COMPLETED"
            ? "text-healthy"
            : scan.status === "FAILED"
              ? "text-critical"
              : "text-medium"
        }
      >
        {scan.status.toLowerCase()}
      </span>,
    ],
    [
      "Environment",
      <span key="e" className="mono">
        {scan.environment}
      </span>,
    ],
    [
      "Repository",
      <span key="r" className="mono">
        {scan.repository || "—"}
      </span>,
    ],
    [
      "Commit",
      scan.commit_sha ? (
        <CopyableValue
          key="c"
          value={scan.commit_sha}
          display={scan.commit_sha.slice(0, 10)}
        />
      ) : (
        "—"
      ),
    ],
    [
      "Workspace",
      <span key="w" className="mono">
        {scan.workspace}
      </span>,
    ],
    [
      "Regions",
      <span key="rg" className="mono">
        {scan.regions.join(", ")}
      </span>,
    ],
    [
      "Account",
      <span key="a" className="mono">
        {scan.account_id}
      </span>,
    ],
    [
      "Terraform",
      <span key="t" className="mono">
        {scan.terraform_version ?? "—"} (plan fmt{" "}
        {scan.plan_format_version ?? "—"})
      </span>,
    ],
    [
      "Exit code",
      <span
        key="x"
        className="mono"
        title="0 = clean, 1 = error, 2 = changes present"
      >
        {scan.terraform_exit_code ?? "—"}
      </span>,
    ],
    ["Started", shortTime(scan.started_at)],
    ["Duration", dur],
    [
      "Plan hash",
      scan.plan_hash ? (
        <CopyableValue
          key="p"
          value={scan.plan_hash}
          display={`${scan.plan_hash.slice(0, 16)}…`}
        />
      ) : (
        "—"
      ),
    ],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h1 className="mono text-[22px] font-semibold tracking-tight">
          Scan {scan.id.slice(0, 8)}
        </h1>
        <span className="text-[13px] text-faint">
          {relativeTime(scan.started_at)}
        </span>
      </div>

      {scan.error && (
        <div className="rounded-md border border-critical/30 bg-critical/5 px-4 py-3 text-[13px] text-critical">
          {scan.error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Scan metadata">
          <dl className="space-y-2 text-[13px]">
            {fields.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4">
                <dt className="text-faint">{k}</dt>
                <dd className="text-text">{v}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section
          title={`Drift events from this scan (${produced.length})`}
          padded={false}
        >
          {produced.length === 0 ? (
            <EmptyState
              {...(scan.status === "COMPLETED"
                ? scan.drift_detected === 0
                  ? {
                      title: "No drift detected by this scan",
                      hint: "The plan's resource_drift was empty — infrastructure matched the baseline.",
                    }
                  : {
                      title: "No drift events to show here",
                      hint: `This scan found ${scan.drift_detected} drifted, but a later scan has since updated those events.`,
                    }
                : {
                    title: "This scan didn't check for drift",
                    hint:
                      scan.status === "FAILED"
                        ? "It failed before finishing, so drift may still exist."
                        : "It hasn't finished yet.",
                  })}
            />
          ) : (
            <ul className="divide-y divide-border">
              {produced.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/drifts/${d.id}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 transition-colors hover:bg-hover"
                  >
                    <SeverityBadge severity={d.severity} score={d.risk_score} />
                    <span className="mono order-first w-full truncate text-[13px] text-text sm:order-none sm:w-0 sm:flex-1">
                      {d.resource_address}
                    </span>
                    <StatusPill status={d.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
