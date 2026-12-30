import Link from "next/link";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Section } from "@/components/Badges";
import { EmptyState, ErrorState } from "@/components/States";
import PageHeader from "@/components/PageHeader";

export const dynamic = "force-dynamic";

function duration(s: { started_at: string; completed_at: string | null }) {
  if (!s.completed_at) return "—";
  const ms =
    new Date(s.completed_at).getTime() - new Date(s.started_at).getTime();
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}

function statusTone(status: string) {
  if (status === "COMPLETED") return "text-healthy";
  if (status === "FAILED") return "text-critical";
  return "text-medium";
}

export default async function ScansPage() {
  const scans = await api.scans().catch(() => null);
  if (!scans) {
    return <ErrorState detail="Couldn't load scan history." />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Scans"
        description="Every Terraform plan PlumbLine ingested"
      />

      <Section padded={false}>
        <div className="overflow-x-auto">
          <table className="rtable">
            <thead>
              <tr className="border-b border-border">
                <th>Scan</th>
                <th>Env</th>
                <th>Commit</th>
                <th>Started</th>
                <th>Duration</th>
                <th className="text-right">Detected</th>
                <th className="text-right">Resolved</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scans.items.map((s) => (
                <tr key={s.id} className="transition-colors hover:bg-hover">
                  <td data-label="Scan">
                    <Link
                      href={`/scans/${s.id}`}
                      className="mono text-[14px] font-medium text-text hover:text-accent md:text-[13px]"
                    >
                      {s.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td data-label="Env" className="mono text-[12px] text-muted">
                    {s.environment}
                  </td>
                  <td
                    data-label="Commit"
                    className="mono text-[12px] text-muted"
                  >
                    {s.commit_sha.slice(0, 7)}
                  </td>
                  <td data-label="Started" className="text-[12px] text-faint">
                    {relativeTime(s.started_at)}
                  </td>
                  <td
                    data-label="Duration"
                    className="mono text-[12px] text-muted"
                  >
                    {duration(s)}
                  </td>
                  <td
                    data-label="Detected"
                    className="md:text-right text-[13px] tabular-nums"
                  >
                    <span
                      className={s.drift_detected ? "text-text" : "text-faint"}
                    >
                      {s.drift_detected}
                    </span>
                  </td>
                  <td
                    data-label="Resolved"
                    className="md:text-right text-[13px] tabular-nums text-faint"
                  >
                    {s.drift_resolved}
                  </td>
                  <td data-label="Status">
                    <span
                      className={`text-[12px] font-medium ${statusTone(s.status)}`}
                    >
                      {s.status.toLowerCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {scans.items.length === 0 && (
            <EmptyState
              title="No scans yet"
              hint="The hourly GitHub Actions workflow ingests plans here."
            />
          )}
        </div>
      </Section>
    </div>
  );
}
