// `sandcastle status --brief`: the recorded run in at most five lines, for a session that must keep its context small.
// Built from the status view's own rows, so the two never disagree about a ticket's group.

import type { Row, Table, ViewGroup } from "./status-rows.ts";
import type { RunState } from "./view-facts.ts";

/** Tickets named on a line before the rest are only counted. */
const NAMED = 8;
/** Red tickets named, each with its reason. */
const REASONS = 3;
const REASON_MAX = 60;

// Newlines collapse first: a reason of several lines would break the five-line limit.
const cut = (s: string, max: number) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

const line = (label: string, items: string[], named = NAMED, join = ", ") =>
  `${label} ${items.length}${items.length ? `: ${items.slice(0, named).join(join)}` : ""}${items.length > named ? ` (+${items.length - named} more)` : ""}`;

export const briefLines = (
  run: { state: RunState; ids: string[]; stopped?: unknown; exitCode?: unknown; stoppedBy?: unknown; queueError?: string },
  table: Pick<Table, "rows" | "later">,
): string[] => {
  const live = run.state === "running" || run.state === "paused";
  const ids = new Set(run.ids);
  // The run's own tickets: outside its record are `apart` rows while it is live, and earlier runs' rows once it ended.
  const own = table.rows.filter((r) => !r.apart && r.state !== "later" && (live || !ids.size || ids.has(r.id)));
  const of = (...groups: ViewGroup[]) => own.filter((r) => groups.includes(r.group));
  const shown = (r: Row) => r.shown;
  const landed = of("merged").map(shown);
  const red = of("needs you").map((r) => `${r.shown} ${r.state}${r.note ? ` (${cut(r.note, REASON_MAX)})` : ""}`);
  // A green ticket is the landing worker's while the run is live, and waits for a person or a run after it.
  const flight = of(...(live ? (["working", "ready"] as const) : (["working"] as const))).map((r) => `${r.shown} ${r.state}`);
  const waiting = [
    ...new Set([
      // An ended run's green tickets wait too, as do its own never started or skipped.
      ...own.filter((r) => ["queued", "blocked", ...(live ? [] : ["ready"])].includes(r.group) || r.state === "skipped").map(shown),
      // Queued and blocked tickets outside the run.
      ...table.rows.filter((r) => (r.group === "queued" || r.group === "blocked") && (r.apart || (!live && ids.size > 0 && !ids.has(r.id)))).map(shown),
      ...table.later.ids,
    ]),
  ];
  const state = run.state === "none" ? "none recorded" : run.state === "ended" ? "ended before its finish" : run.state;
  const why = typeof run.stopped === "string" && run.stopped ? ` - STOPPED${live ? " landing" : ""}: ${cut(run.stopped, 120)}` : "";
  // How an unclean run ended: who stopped it, else its exit code.
  const by = typeof run.stoppedBy === "string" && run.stoppedBy ? ` - stopped by ${cut(run.stoppedBy, 60)}` : "";
  const exit = !by && typeof run.exitCode === "number" && run.exitCode !== 0 ? ` - exit ${run.exitCode}` : "";
  return [
    `run: ${state}${why}${live ? "" : by || exit}`,
    line("landed", landed),
    line("red", red, REASONS, "; "),
    line("in flight", flight),
    line("waiting", waiting) + (run.queueError ? ` (queue not read: ${cut(run.queueError, 80)})` : ""),
  ];
};
