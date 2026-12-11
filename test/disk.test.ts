// The free-space check: a start warns under the soft threshold and is refused under the hard minimum,
// and doctor's lines say warn or FIX, over made-up readings (no Docker, network or model calls).
//
//   pnpm test:file test/disk.test.ts

import assert from "node:assert/strict";
import { test } from "node:test";
import { DISK_HARD_BYTES, DISK_SOFT_BYTES, diskLines, diskPlaces, diskStartCheck, dockerRootOf, freeBytes } from "../src/disk.ts";
import { OperatorError } from "../src/errors.ts";

const GB = 1024 ** 3;
const places = (project: number | undefined, docker?: number) => diskPlaces("/work/proj", docker === undefined ? undefined : "/var/lib/docker", (p) => (p === "/work/proj" ? project : docker));

test("a start with plenty of space says nothing", () => {
  assert.deepEqual(diskStartCheck(places(100 * GB, 100 * GB)), []);
});

test("a start under the soft threshold warns with the path and what frees space", () => {
  const [line, ...rest] = diskStartCheck(places(100 * GB, 12 * GB));
  assert.equal(rest.length, 0);
  assert.match(line, /^warn only 12\.0 GB free on Docker's data root \(\/var\/lib\/docker\)/);
  assert.match(line, /docker builder prune/);
});

test("a start under the hard minimum is refused: NOT STARTED, the free space, the path, the fix", () => {
  assert.throws(
    () => diskStartCheck(places(2 * GB, 100 * GB)),
    (e: unknown) => e instanceof OperatorError && e.message.startsWith("NOT STARTED: only 2.0 GB free on the project (/work/proj)") && /docker builder prune/.test(e.message),
  );
});

test("a place whose space cannot be read is not judged", () => {
  assert.deepEqual(diskStartCheck(places(undefined)), []);
  assert.deepEqual(diskLines(places(undefined)), []);
});

test("doctor's disk lines: warn under the soft threshold, fix under the hard minimum, none above", () => {
  assert.deepEqual(diskLines(places(DISK_SOFT_BYTES)), []);
  assert.equal(diskLines(places(DISK_SOFT_BYTES - 1))[0].level, "warn");
  assert.equal(diskLines(places(DISK_HARD_BYTES))[0].level, "warn");
  const [fix] = diskLines(places(DISK_HARD_BYTES - 1));
  assert.equal(fix.level, "fix");
  assert.match(fix.text, /free on the project \(\/work\/proj\)/);
});

test("Docker's data root comes out of docker info, and only when it names one", () => {
  assert.equal(dockerRootOf('{"DockerRootDir":"/var/lib/docker"}'), "/var/lib/docker");
  assert.equal(dockerRootOf("{}"), undefined);
  assert.equal(dockerRootOf("not json"), undefined);
  assert.equal(dockerRootOf(undefined), undefined);
});

test("free space is read from the real filesystem, and an absent path reads nothing", () => {
  assert.ok((freeBytes(".") ?? 0) > 0);
  assert.equal(freeBytes("/no/such/path/here"), undefined);
});
