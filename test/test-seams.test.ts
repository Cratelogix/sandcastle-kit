// `requireTestSeams`: a ticket whose body has no "Test seams" line is held for a person before an agent runs, and
// a ticket that names its seams is not. The line is the ticket's own; no person confirms the seams it names.
//
//   pnpm test:file test/test-seams.test.ts

import assert from "node:assert/strict";
import { test } from "node:test";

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
