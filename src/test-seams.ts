// `requireTestSeams`: a ticket must name the public boundaries its tests go through, in a "Test seams" line. The
// worker takes the named seams as given; no person confirms them. A ticket without the line is held before any agent runs.

const LINE = /^[ \t>*#-]*\**test seams\**[ \t]*:?\**[ \t]*(.*)$/i;
const FENCE = /^[ \t]*(`{3,}|~{3,})/;

/** True when `lines` holds a Test seams line that names seams: text after it, or for a heading, a line of words below it. */
const names = (lines: string[]): boolean => {
  let fence: string | undefined;
  const live: string[] = [];
  // A fenced block and an indented code block are examples, not the ticket's own line.
  for (const line of lines) {
    const f = FENCE.exec(line)?.[1];
    if (fence) {
      if (f && f[0] === fence[0] && f.length >= fence.length) fence = undefined;
    } else if (f) fence = f;
    else if (!/^( {4}|\t)/.test(line)) live.push(line);
  }
  return live.some((line, i) => {
    const m = LINE.exec(line);
    if (!m) return false;
    if (m[1].trim() !== "") return true;
    // A heading names its seams on the next non-blank line, which must hold words and not be another heading.
    const below = live.slice(i + 1).find((l) => l.trim() !== "");
    return /^[ \t>*]*#/.test(line) && below !== undefined && /^[^#]*\w/.test(below);
  });
};

/** The hold for a ticket body with no non-empty "Test seams" line, or undefined when the ticket names its seams. */
export const testSeamsHold = (body: string | undefined): { kind: "held"; why: string; note: string } | undefined => {
  if (names((body ?? "").split("\n"))) return undefined;
  const why = "the ticket has no Test seams line naming the public boundaries its tests go through";
  return { kind: "held", why, note: `Sandcastle held this: ${why}. Add the line, then \`sandcastle requeue\` it.` };
};
