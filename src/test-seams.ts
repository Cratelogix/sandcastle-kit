// `requireTestSeams`: a ticket must name the public boundaries its tests go through, in a "Test seams" line. The
// worker takes the named seams as given; no person confirms them. A ticket without the line is held before any agent runs.

const LINE = /^[ \t>*#-]*\**test seams\**[ \t]*:?\**[ \t]*(.*)$/im;

/** The hold for a ticket body with no non-empty "Test seams" line, or undefined when the ticket names its seams. */
export const testSeamsHold = (body: string | undefined): { kind: "held"; why: string; note: string } | undefined => {
  // A fenced block is an example, not the ticket's own line.
  const text = (body ?? "").replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(^[ \t]*\1[^\n]*$|(?![\s\S]))/gm, "");
  const m = LINE.exec(text);
  // A heading names its seams on the next non-blank line (a line with words, not another heading or a rule), a "Test seams: x" line on the same line.
  const below = text.slice(m ? m.index + m[0].length : 0).trimStart();
  const named = m && (m[1].trim() !== "" || (/^[ \t>*]*#/.test(m[0]) && /^[^#\n]*\w/.test(below)));
  if (named) return undefined;
  const why = "the ticket has no Test seams line naming the public boundaries its tests go through";
  return { kind: "held", why, note: `Sandcastle held this: ${why}. Add the line, then \`sandcastle requeue\` it.` };
};
