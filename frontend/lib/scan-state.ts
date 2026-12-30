// What the scan history lets us claim about the infrastructure. "No active
// drift" only means "all clear" when a scan finished and looked.
import type { Overview, Scan } from "./types";

type ScanLike = Pick<Scan, "id" | "status" | "completed_at" | "drift_detected"> & {
  environment?: string;
  error?: string | null;
};

export type ScanState =
  /** Every environment's latest finished scan completed. */
  | { kind: "verified"; latest: ScanLike; driftedResources: number }
  /** An environment's latest finished scan failed. */
  | { kind: "failed"; failed: ScanLike; lastGood: ScanLike | null }
  /** A scan has started but none has finished for that environment. */
  | { kind: "unfinished"; scan: ScanLike }
  | { kind: "never" }
  /** Scan history could not be loaded. */
  | { kind: "unavailable" };

/** `scans` must be newest first, as the API returns them; null = not loaded. */
export function scanState(
  scans: Scan[] | null,
  lastScan: Overview["last_scan"],
): ScanState {
  if (!scans) {
    // The overview only carries the newest scan, so it can prove a failure
    // but not that every environment is clean.
    return lastScan?.status === "FAILED"
      ? { kind: "failed", failed: lastScan as ScanLike, lastGood: null }
      : { kind: "unavailable" };
  }
  if (scans.length === 0) return { kind: "never" };

  const latestFinished = new Map<string, Scan>();
  for (const s of scans) {
    if (s.status !== "RUNNING" && !latestFinished.has(s.environment)) {
      latestFinished.set(s.environment, s);
    }
  }

  const finished = [...latestFinished.values()];
  const failed = finished.find((s) => s.status === "FAILED");
  if (failed) {
    const lastGood = scans.find(
      (s) => s.environment === failed.environment && s.status === "COMPLETED",
    );
    return { kind: "failed", failed, lastGood: lastGood ?? null };
  }
  const unfinished = scans.find((s) => !latestFinished.has(s.environment));
  if (unfinished) return { kind: "unfinished", scan: unfinished };
  return {
    kind: "verified",
    latest: finished[0],
    driftedResources: finished.reduce((n, s) => n + s.drift_detected, 0),
  };
}
