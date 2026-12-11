// Free disk space, checked before a run starts and by `sandcastle doctor`: a disk that fills mid-run
// fails a sandbox's git index.lock and truncates files, and nothing warned beforehand.

import { statfsSync } from "node:fs";
import { OperatorError } from "./errors.ts";

const GB = 1024 ** 3;
/** Under this a run starts with a warning: a few worktrees, an image build and their logs take about this much. */
export const DISK_SOFT_BYTES = 20 * GB;
/** Under this a run does not start: git cannot write an index.lock and files are truncated. */
export const DISK_HARD_BYTES = 5 * GB;

/** Free bytes (for a non-root user) on the filesystem holding `path`; undefined when it cannot be read. */
export const freeBytes = (path: string): number | undefined => {
  try {
    const s = statfsSync(path);
    return s.bavail * s.bsize;
  } catch {
    return undefined;
  }
};

const gb = (bytes: number) => `${(bytes / GB).toFixed(1)} GB`;

export type DiskPlace = { what: string; path: string; free: number | undefined };

/** The places a run writes to: the project and, when docker names it and it can be read, Docker's data root. */
export const diskPlaces = (project: string, dockerRoot?: string, free = freeBytes): DiskPlace[] =>
  [{ what: "the project", path: project }, ...(dockerRoot ? [{ what: "Docker's data root", path: dockerRoot }] : [])].map((p) => ({ ...p, free: free(p.path) }));

/** `DockerRootDir` out of `docker info --format '{{json .}}'`; undefined when absent or unreadable. */
export const dockerRootOf = (info: string | undefined): string | undefined => {
  try {
    const dir = (JSON.parse(info ?? "") as { DockerRootDir?: unknown }).DockerRootDir;
    return typeof dir === "string" && dir ? dir : undefined;
  } catch {
    return undefined;
  }
};

const FREES = "`docker builder prune` (or `docker system prune`) frees Docker's space; old files under `.sandcastle/logs/archive` free the project's";

/** One doctor line per place that is low: `fix` under the hard minimum, `warn` under the soft threshold. Nothing when all are fine or unreadable. */
export const diskLines = (places: DiskPlace[]): { level: "warn" | "fix"; text: string; fix: string }[] =>
  places.flatMap((p) => {
    if (p.free === undefined || p.free >= DISK_SOFT_BYTES) return [];
    const level = p.free < DISK_HARD_BYTES ? "fix" : "warn";
    return [{ level, text: `${gb(p.free)} free on ${p.what} (${p.path}); a run needs ${gb(level === "fix" ? DISK_HARD_BYTES : DISK_SOFT_BYTES)}`, fix: `${FREES}.` }];
  });

/**
 * The start's check: throws NOT STARTED under the hard minimum, returns the warning lines under the soft threshold.
 */
export const diskStartCheck = (places: DiskPlace[]): string[] => {
  const low = places.filter((p) => p.free !== undefined && p.free < DISK_SOFT_BYTES);
  const full = low.find((p) => (p.free as number) < DISK_HARD_BYTES);
  if (full) {
    throw new OperatorError(
      `NOT STARTED: only ${gb(full.free as number)} free on ${full.what} (${full.path}); a run needs at least ${gb(DISK_HARD_BYTES)} or git and the files it writes fail mid-run. ${FREES}.`,
    );
  }
  return low.map((p) => `warn only ${gb(p.free as number)} free on ${p.what} (${p.path}); under ${gb(DISK_SOFT_BYTES)} a run can fill the disk - ${FREES}.`);
};
