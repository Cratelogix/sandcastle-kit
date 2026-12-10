// `requireTestSeams`: a ticket must name the public boundaries its tests go through, in a "Test seams" line. The
// worker takes the named seams as given; no person confirms them. A ticket without the line is held before any agent runs.

const LINE = /^[ \t>#-]*(?:\*[ \t]+)?\**test seams\**(?:[ \t]*:\**[ \t]*(.*)|[ \t]*#*[ \t]*$)/i;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
// A label with nothing real after it: a placeholder is not a seam.
const PLACEHOLDER = /^[\s:.*_#-]*(?:(?:tbd|tba|todo|none|n\/a|na|unknown)[\s.*_#-]*)?$/i;

/** True when `lines` holds a Test seams line that names seams: text after it, or for a heading, a line of words below it. */
const hasNamedSeams = (lines: string[]): boolean => {
  let fence: string | undefined;
  const live: string[] = [];
  // A fenced block is an example, not the ticket's own line.
  for (const line of lines) {
    const m = FENCE.exec(line);
    const f = m?.[1];
    if (fence) {
      // A closing fence carries no info string.
      if (f && f[0] === fence[0] && f.length >= fence.length && m![2].trim() === "") fence = undefined;
    } else if (f) fence = f;
    else live.push(line);
  }
  return live.some((line, i) => {
    const m = LINE.exec(line);
    if (!m) return false;
    const label = m[1] ?? "";
    if (!PLACEHOLDER.test(label)) return true;
    // An explicit placeholder on the label line is final: the lines below do not rescue it.
    if (label.trim() !== "") return false;
    // A heading names its seams on the next non-blank line, which must hold words and not be another heading.
    const below = live.slice(i + 1).find((l) => l.trim() !== "");
    return /^[ \t>*]*#/.test(line) && below !== undefined && /^[^#]*\w/.test(below) && !PLACEHOLDER.test(below);
  });
};

/** The hold for a ticket body with no non-empty "Test seams" line, or undefined when the ticket names its seams. */
export const testSeamsHold = (body: string | undefined): { kind: "held"; why: string; note: string } | undefined => {
  if (hasNamedSeams((body ?? "").split(/\r\n|[\r\n\u2028\u2029]/))) return undefined;
  const why = "the ticket has no Test seams line naming the public boundaries its tests go through";
  return { kind: "held", why, note: `Sandcastle held this: ${why}. Add the line, then \`sandcastle requeue\` it.` };
};
