// `land: "pr"`: a ticket's worktree is cut from the remote's base, fetched when the ticket starts, so a
// local base that is behind or ahead of GitHub never decides what the ticket builds on. Real git in
// temp repos (a bare remote); no Docker, model or network.
//
//   pnpm test:file test/worktree-from-origin.test.ts

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

process.env.XDG_CACHE_HOME = mkdtempSync(join(tmpdir(), "sandcastle-test-"));
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sandcastle-test-"));
const { addWorktree } = await import("../src/guard.ts");
type Project = import("../src/config.ts").Project;

const TMP = mkdtempSync(join(tmpdir(), "sandcastle-from-origin-"));
after(() => rmSync(TMP, { recursive: true, force: true }));
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" }).trim();

const setup = () => {
  const remote = join(TMP, `r${Math.random().toString(36).slice(2)}.git`);
  const root = join(TMP, `w${Math.random().toString(36).slice(2)}`);
  git(TMP, "init", "-q", "--bare", "-b", "main", remote);
  git(TMP, "init", "-q", "-b", "main", root);
  git(root, "remote", "add", "origin", remote);
  git(root, "commit", "-q", "--allow-empty", "-m", "start");
  git(root, "push", "-q", "origin", "HEAD:main");
  return { remote, root };
};
const pushedAhead = (remote: string) => {
  const other = join(TMP, `o${Math.random().toString(36).slice(2)}`);
  git(TMP, "clone", "-q", remote, other);
  writeFileSync(join(other, "new.txt"), "x\n");
  git(other, "add", "new.txt");
  git(other, "commit", "-q", "-m", "landed on GitHub");
  git(other, "push", "-q", "origin", "HEAD:main");
  return git(other, "rev-parse", "HEAD");
};

test("in pr mode the ticket branch starts at origin/main, fetched at ticket start", async () => {
  const { remote, root } = setup();
  const remoteTip = pushedAhead(remote);
  git(root, "commit", "-q", "--allow-empty", "-m", "local only");
  const project = { root, name: "fixture", baseBranch: "main", land: "pr" } as unknown as Project;
  await addWorktree(project, "agent/issue-1");
  assert.equal(git(root, "rev-parse", "agent/issue-1"), remoteTip);
});

test("in merge mode the branch still starts at the local base", async () => {
  const { remote, root } = setup();
  pushedAhead(remote);
  const project = { root, name: "fixture", baseBranch: "main", land: "merge" } as unknown as Project;
  await addWorktree(project, "agent/issue-1");
  assert.equal(git(root, "rev-parse", "agent/issue-1"), git(root, "rev-parse", "main"));
});
