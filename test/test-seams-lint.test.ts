// With `requireTestSeams`, `queue --lint` and `requeue` report a ticket the run would hold at its start for a
// missing Test seams line, with the run's own reason (`testSeamsHold`). Ticket files in a temp git repo; no
// Docker, gh, model calls or network.
//
//   pnpm test:file test/test-seams-lint.test.ts

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runKit } from "./cli-spawn.ts";

const XDG = mkdtempSync(join(tmpdir(), "sandcastle-test-"));
process.env.XDG_CONFIG_HOME = XDG;
delete process.env.LINEAR_API_KEY;
const { lintQueue } = await import("../src/lint.ts");
const { testSeamsHold } = await import("../src/test-seams.ts");
const { makeTracker } = await import("../src/tracker.ts");
const { fakeTracker } = await import("./fixtures.ts");
type Project = import("../src/config.ts").Project;

const GIT = ["-c", "user.name=T", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"];
const git = (root: string, ...a: string[]) => execFileSync("git", [...GIT, ...a], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const ticket = (title: string, status: string, extra = "") => `# ${title}\n\nStatus: ${status}\n\nDo it.\n${extra}\n## Comments\n`;
const WHY = testSeamsHold("")!.why;

const repo = (requireTestSeams: boolean) => {
  const root = mkdtempSync(join(tmpdir(), "sandcastle-seams-lint-"));
  git(root, "init", "-q", "-b", "main");
  mkdirSync(join(root, ".scratch/shop/issues"), { recursive: true });
  mkdirSync(join(root, ".sandcastle"), { recursive: true });
  const t = (n: string, s: string) => writeFileSync(join(root, ".scratch/shop/issues", n), s);
  t("01-bare.md", ticket("Bare", "ready-for-agent"));
  t("02-ok.md", ticket("Ok", "ready-for-agent", "\nTest seams: the CLI\n"));
  t("03-parked.md", ticket("Parked", "needs-human"));
  writeFileSync(join(root, ".sandcastle/rules.md"), "rules\n");
  writeFileSync(join(root, ".sandcastle/config.ts"), `export default { name: "t", gates: [{ name: "g", command: "true" }], tracker: "files", requireTestSeams: ${requireTestSeams} };\n`);
  git(root, "add", "-A");
  git(root, "commit", "-qm", "t");
  const project = { root, name: "t", baseBranch: "main", label: "ready-for-agent", requireTestSeams, tracker: fakeTracker({ kind: "files" }) } as unknown as Project;
  return { root, project, tracker: makeTracker(project) };
};

test("queue --lint lists a queued ticket with no Test seams line, with the run's reason, and not one that names seams", async () => {
  const { project, tracker } = repo(true);
  const text = (await lintQueue(project, tracker, tracker.queued(false))).join("\n");
  assert.ok(text.includes(`problems:\n    shop-01 would be held at the run's start: ${WHY}`), text);
  assert.ok(!/shop-02 would be held/.test(text), text);
});

test("queue --lint says nothing about seams when requireTestSeams is off", async () => {
  const { project, tracker } = repo(false);
  const text = (await lintQueue(project, tracker, tracker.queued(false))).join("\n");
  assert.match(text, /problems: none/);
});

test("requeue warns that the run would hold the ticket, and still requeues it", () => {
  const { root, tracker } = repo(true);
  const r = runKit(["requeue", "shop-03"], { cwd: root, env: { ...process.env, XDG_CONFIG_HOME: XDG, GIT_CEILING_DIRECTORIES: tmpdir(), GIT_AUTHOR_NAME: "T", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "T", GIT_COMMITTER_EMAIL: "t@example.com" }, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /shop-03 is back in the queue/);
  assert.ok(r.stdout.includes(`shop-03 would be held at the run's start: ${WHY}`), r.stdout);
  assert.ok(tracker.queued(false).some((q) => q.id === "shop-03"));
});
