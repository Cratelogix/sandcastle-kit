// `sandcastle status --brief`: a few lines however many tickets the run has, never the live view.
//
//   pnpm test:file test/status-brief.test.ts

import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { briefLines } from "../src/status-brief.ts";
import type { Row, ViewGroup } from "../src/status-rows.ts";
import { buildFixture } from "./status-fixture.ts";
import { spawnStatus, viewEnv } from "./status-run.ts";

const TMP = mkdtempSync(join(tmpdir(), "sandcastle-status-brief-"));
after(() => rmSync(TMP, { recursive: true, force: true }));

const rows = (group: ViewGroup, state: string, from: number, n: number, extra: Partial<Row> = {}) =>
  Array.from({ length: n }, (_, i) => ({ id: String(from + i), shown: `#${from + i}`, group, state, note: "", apart: false, ...extra }) as Row);

test("sixty tickets are five lines, each list cut with a count", () => {
  const table = {
    rows: [...rows("merged", "merged", 1, 30), ...rows("needs you", "gate red", 31, 5, { note: "pytest ".repeat(30) }), ...rows("working", "impl", 36, 3), ...rows("queued", "queued", 39, 22)],
    later: { ids: ["#900"], blocked: 0 },
  };
  const lines = briefLines({ state: "running", ids: table.rows.map((r) => r.id) }, table);
  assert.equal(lines.length, 5);
  assert.equal(lines[0], "run: running");
  assert.equal(lines[1], "landed 30: #1, #2, #3, #4, #5, #6, #7, #8 (+22 more)");
  assert.match(lines[2]!, /^red 5: #31 gate red \(pytest .*…\); .* \(\+2 more\)$/);
  assert.equal(lines[3], "in flight 3: #36 impl, #37 impl, #38 impl");
  assert.match(lines[4]!, /^waiting 23: .*\(\+15 more\)$/);
});

test("an ended run counts its own tickets, not an earlier run's rows", () => {
  const table = { rows: [...rows("merged", "merged", 1, 2), ...rows("ready", "ready", 5, 1)], later: { ids: [], blocked: 0 } };
  const lines = briefLines({ state: "finished", ids: ["2", "5"] }, table);
  assert.deepEqual(lines, ["run: finished", "landed 1: #2", "red 0", "in flight 0", "waiting 1: #5"]);
});

test("status 10 --brief prints five lines and exits, with no live view", () => {
  for (const kind of ["live", "ended"] as const) {
    const fixture = buildFixture(kind, mkdtempSync(join(TMP, `${kind}-`)));
    try {
      const r = spawnStatus(["10", "--brief"], { encoding: "utf8", env: viewEnv(fixture), stdio: ["ignore", "pipe", "pipe"], timeout: 60_000 });
      assert.equal(r.status, 0, r.stderr);
      assert.ok(!r.stdout.includes("\u001b"), "an escape sequence");
      assert.equal(r.stdout.trimEnd().split("\n").length, 5, r.stdout);
    } finally {
      fixture.stop();
    }
  }
});
