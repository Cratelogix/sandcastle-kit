// `requireTestSeams`: a ticket whose body has no "Test seams" line is held for a person before an agent runs, and
// a ticket that names its seams is not. The line is the ticket's own; no person confirms the seams it names.
//
//   pnpm test:file test/test-seams.test.ts

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadProject } from "../src/config.ts";

const { testSeamsHold } = await import("../src/test-seams.ts");

test("a body with no Test seams line is held, naming the missing line", () => {
  const held = testSeamsHold("## What\n\nDo a thing.\n");
  assert.equal(held?.kind, "held");
  assert.match(held!.why, /Test seams/);
  assert.match(held!.note, /requeue/);
});

test("a Test seams line with seams after it is accepted, bolded, bulleted or as a heading", () => {
  for (const body of ["Test seams: the /v1/marker-rules route", "- **Test seams**: core/store public API", "## Test seams\n\n- the CLI"]) {
    assert.equal(testSeamsHold(body), undefined, body);
  }
});

test("an empty Test seams line is held", () => {
  assert.equal(testSeamsHold("Test seams:\n\nother text")?.kind, "held");
  assert.equal(testSeamsHold("Test seams: \n")?.kind, "held");
});

test("a missing body is held", () => {
  assert.equal(testSeamsHold(undefined)?.kind, "held");
});

test("a heading with only another heading below it is held", () => {
  assert.equal(testSeamsHold("## Test seams\n\n## Details\n\nImplement the feature")?.kind, "held");
});

test("a heading with only a rule below it is held", () => {
  assert.equal(testSeamsHold("## Test seams\n\n---\n\n## Details")?.kind, "held");
});

test("a Test seams line inside a fenced block is an example and does not count", () => {
  assert.equal(testSeamsHold("Example:\n\n```\nTest seams: the /example route\n```\n\nDo it.")?.kind, "held");
  assert.equal(testSeamsHold("```\nx\n```\nTest seams: the CLI")?.kind, undefined);
});

test("a second Test seams line that names seams counts after an empty one; a line nested under a list item counts", () => {
  assert.equal(testSeamsHold("Test seams:\n\nmore\n\nTest seams: the CLI"), undefined);
  assert.equal(testSeamsHold("- Scope\n    - Test seams: POST /api/orders\n"), undefined);
});

test("a placeholder under the heading, or a star bullet with seams, behaves as for a label", () => {
  assert.equal(testSeamsHold("## Test seams\n\nTBD")?.kind, "held");
  assert.equal(testSeamsHold("* Test seams: the CLI"), undefined);
  assert.equal(testSeamsHold("    ````\nTest seams: the CLI"), undefined);
});

test("an empty heading with closing hashes is held, and long punctuation is checked in linear time", () => {
  assert.equal(testSeamsHold("## Test seams ##")?.kind, "held");
  assert.equal(testSeamsHold(`Test seams: ${".".repeat(60000)}x`), undefined);
});

test("a heading label with a placeholder is held even with prose below, and CRLF text is read", () => {
  assert.equal(testSeamsHold("## Test seams: none\n\nFix the login redirect.")?.kind, "held");
  assert.equal(testSeamsHold("```\r\nx\r\n```\r\nTest seams: the CLI\r\n"), undefined);
});

test("prose that starts with the words is not the line; a lone CR or U+2028 ends the line", () => {
  assert.equal(testSeamsHold("Test seams are important to us, so we want coverage")?.kind, "held");
  assert.equal(testSeamsHold("Test seams: src/api.ts\rmore"), undefined);
  assert.equal(testSeamsHold("**Test seams:** the CLI"), undefined);
});

test("a placeholder after the label is held", () => {
  for (const v of ["TBD", "none", "n/a", "TODO."]) assert.equal(testSeamsHold(`Test seams: ${v}`)?.kind, "held", v);
});

test("a fence line with an info string does not close an open block", () => {
  assert.equal(testSeamsHold("```text\n```python\nTest seams: fake route\n```\n")?.kind, "held");
});

test("requireTestSeams that is not true or false is refused when the config loads", async () => {
  const root = mkdtempSync(join(tmpdir(), "sc-seams-"));
  mkdirSync(join(root, ".sandcastle"));
  writeFileSync(join(root, ".sandcastle/config.ts"), 'export default { name: "t", gates: [{ name: "t", command: "true" }], requireTestSeams: "false" };\n');
  try {
    await assert.rejects(loadProject(root), /requireTestSeams must be true or false, not "false"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a placeholder followed by words is held; a repeated label under the heading is held", () => {
  for (const v of ["TBD (ask the team)", "N/A, no public boundaries", "none - decide later"]) assert.equal(testSeamsHold(`Test seams: ${v}`)?.kind, "held", v);
  assert.equal(testSeamsHold("## Test seams\n\nTest seams\n\nmore")?.kind, "held");
  assert.equal(testSeamsHold("Test seams: nonexistent-route handler"), undefined);
});

test("long punctuation is read in linear time", () => {
  const t = Date.now();
  testSeamsHold(`Test seams: ${".".repeat(60000)}x`);
  assert.ok(Date.now() - t < 1000);
});

test("a real seam that starts with a placeholder word is kept; a backtick in a fence info string is no fence", () => {
  assert.equal(testSeamsHold("Test seams: Todo list API"), undefined);
  assert.equal(testSeamsHold("Test seams: None-of-the-above router"), undefined);
  assert.equal(testSeamsHold("```a`b\nTest seams: the CLI"), undefined);
});
