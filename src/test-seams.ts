// `requireTestSeams`: a ticket must name the public boundaries its tests go through, in a "Test seams" line. The
// worker takes the named seams as given; no person confirms them. A ticket without the line is held before any agent runs.

const LINE = /^[ \t>#-]*(?:\*[ \t]+)?\**test seams\**(?:[ \t]*:\**[ \t]*(.*)|[ \t]*#*[ \t]*$)/i;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
// A label with nothing real after it: a placeholder is not a seam.
// A placeholder word that opens the text is final, whatever words follow it.
const PLACEHOLDER = /^[\s:.*_#-]*(?:(?:tbd|tba|todo|none|n\/a|na|unknown)(?=\s*(?:$|[,.:;([*_#]|-\s))[\s\S]*)?$/i;

export type Hold = { kind: "held"; why: string; note: string };

/** The lines outside fenced blocks: a fenced block is an example, not the ticket's own line. */
const liveLines = (lines: string[]): string[] => {
  let fence: string | undefined;
  const live: string[] = [];
  for (const line of lines) {
    const m = FENCE.exec(line);
    const f = m?.[1];
    if (fence) {
      // A closing fence carries no info string.
      if (f && f[0] === fence[0] && f.length >= fence.length && m![2].trim() === "") fence = undefined;
    } else if (f && !(f[0] === "`" && m![2].includes("`"))) fence = f;
    else live.push(line);
  }
  return live;
};

/** True when `live` holds a Test seams line that names seams: text after it, or for a heading, a line of words below it. */
const namesSeams = (live: string[]): boolean =>
  live.some((line, i) => {
    const m = LINE.exec(line);
    if (!m) return false;
    const label = m[1] ?? "";
    if (!PLACEHOLDER.test(label)) return true;
    // An explicit placeholder on the label line is final: the lines below do not rescue it.
    if (label.trim() !== "") return false;
    // A heading names its seams on the next non-blank line, which must hold words and not be a heading or the label again.
    const below = live.slice(i + 1).find((l) => l.trim() !== "");
    return /^[ \t>*]*#/.test(line) && below !== undefined && /^[^#]*\w/.test(below) && !PLACEHOLDER.test(below) && !LINE.test(below);
  });

/** The hold for a ticket body with no non-empty "Test seams" line, or undefined when the ticket names its seams. */
export const testSeamsHold = (body: string | undefined): Hold | undefined => {
  if (namesSeams(liveLines((body ?? "").split(/\r\n|[\r\n\u2028\u2029]/)))) return undefined;
  const why = "the ticket has no Test seams line naming the public boundaries its tests go through";
  return { kind: "held", why, note: `Sandcastle held this: ${why}. Add the line, then \`sandcastle requeue\` it.` };
};

/** The line `queue --lint` and `requeue` print for a ticket the run would hold at its start for the missing line, using the run's own check and reason. */
export const seamsStartLine = (requireTestSeams: boolean | undefined, ref: string, body: string | undefined): string | undefined => {
  const hold = requireTestSeams ? testSeamsHold(body) : undefined;
  return hold && `${ref} would be held at the run's start: ${hold.why}. Add the line before the run.`;
};
