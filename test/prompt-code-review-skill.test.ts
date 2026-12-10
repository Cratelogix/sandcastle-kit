// The review pass runs the project's `code-review` skill: fixed point the merge-base with origin/main,
// spec the ticket, standards `CODING_STANDARDS.md`, rerun until it reports none.
//
//   pnpm test:file test/prompt-code-review-skill.test.ts

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const text = readFileSync(join(import.meta.dirname, "..", "prompts/review.md"), "utf8").replace(/\s+/g, " ");

test("the review prompt runs the code-review skill against the merge-base, the ticket and CODING_STANDARDS.md", () => {
  assert.match(text, /run that skill over this branch/);
  assert.match(text, /fixed point `git merge-base origin\/main HEAD`/);
  assert.match(text, /spec the ticket above, standards `CODING_STANDARDS.md`/);
  assert.match(text, /Fix every finding and run the skill again, until it reports none/);
});
