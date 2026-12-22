// `sandcastle status --brief`: the recorded run in at most five lines, for a session that must keep its context small.
// Built from the status view's own rows, so the two never disagree about a ticket's group.

import type { Row, Table, ViewGroup } from "./status-rows.ts";
import type { RunState } from "./view-facts.ts";

/** Tickets named on a line before the rest are only counted. */
const NAMED = 8;
/** Red tickets named, each with its reason. */
const REASONS = 3;
const REASON_MAX = 60;

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

const line = (label: string, items: string[], named = NAMED, join = ", ") =>
  `${label} ${items.length}${items.length ? `: ${items.slice(0, named).join(join)}` : ""}${items.length > named ? ` (+${items.length - named} more)` : ""}`;

export const briefLines = (
  run: { state: RunState; ids: string[]; stopped?: unknown; queueError?: string },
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
    ...of(...(live ? (["queued", "blocked", "later"] as const) : (["ready"] as const))).map(shown),
    // Queued and blocked tickets outside the run.
    ...table.rows.filter((r) => (r.group === "queued" || r.group === "blocked") && (r.apart || (!live && ids.size > 0 && !ids.has(r.id)))).map(shown),
    ...table.later.ids,
  ];
  const state = run.state === "none" ? "none recorded" : run.state === "ended" ? "ended before its finish" : run.state;
  return [
    `run: ${state}${typeof run.stopped === "string" && run.stopped ? ` - STOPPED landing: ${cut(run.stopped, 120)}` : ""}`,
    line("landed", landed),
    line("red", red, REASONS, "; "),
    line("in flight", flight),
    line("waiting", waiting) + (run.queueError ? ` (queue not read: ${cut(run.queueError, 80)})` : ""),
  ];
};
