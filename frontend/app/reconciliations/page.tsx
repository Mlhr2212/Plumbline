import Link from "next/link";
import { ExternalLink, GitPullRequest } from "lucide-react";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Section } from "@/components/Badges";
import { EmptyState, ErrorState } from "@/components/States";
import PageHeader from "@/components/PageHeader";

export const dynamic = "force-dynamic";

export default async function ReconciliationsPage() {
  const page = await api.reconciliations().catch(() => null);
  if (!page) {
    return <ErrorState detail="Couldn't load reconciliations." />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reconciliations"
        description="Reviewable proposals — nothing applies automatically"
      />

      <Section padded={false}>
        {page.items.length === 0 ? (
          <EmptyState
            icon={GitPullRequest}
            title="No reconciliations yet"
            hint="When you request remediation on a drift event, a reviewable proposal lands here with its PR link."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="rtable">
              <thead>
                <tr className="border-b border-border">
                  <th>Resource</th>
                  <th>Strategy</th>
                  <th>Risk</th>
                  <th>Status</th>
                  <th>PR</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {page.items.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-hover">
                    <td data-label="Resource">
                      <Link
                        href={`/drifts/${r.drift_event_id}`}
                        className="mono text-[14px] font-medium text-text hover:text-accent md:text-[13px]"
                      >
                        {r.resource_address}
                      </Link>
                    </td>
                    <td
                      data-label="Strategy"
                      className="mono text-[12px] text-muted"
                    >
                      {r.strategy}
                    </td>
                    <td data-label="Risk" className="text-[13px] text-muted">
                      {r.risk.toLowerCase()}
                    </td>
                    <td data-label="Status" className="text-[13px] text-muted">
                      {r.status.toLowerCase().replace(/_/g, " ")}
                    </td>
                    <td data-label="PR">
                      {r.pr_url ? (
                        <a
                          href={r.pr_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[13px] text-accent hover:underline"
                        >
                          #{r.pr_number ?? "PR"} <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className="text-[12px] text-faint">—</span>
                      )}
                    </td>
                    <td data-label="Created" className="text-[12px] text-faint">
                      {relativeTime(r.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
