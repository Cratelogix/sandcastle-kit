// `requireTestSeams`: a ticket must name the public boundaries its tests go through, in a "Test seams" line. The
// worker takes the named seams as given; no person confirms them. A ticket without the line is held before any agent runs.

const LINE = /^[ \t>*#-]*\**test seams\**[ \t]*:?\**[ \t]*(.*)$/im;

/** The hold for a ticket body with no non-empty "Test seams" line, or undefined when the ticket names its seams. */
export const testSeamsHold = (body: string | undefined): { kind: "held"; why: string; note: string } | undefined => {
  const text = body ?? "";
  const m = LINE.exec(text);
  // A heading names its seams on the lines below it, a "Test seams: x" line on the same line.
  const named = m && (m[1].trim() !== "" || /\S/.test(text.slice(m.index + m[0].length)) && /^[ \t>*#-]*#/.test(m[0]));
  if (named) return undefined;
  const why = "the ticket has no Test seams line naming the public boundaries its tests go through";
  return { kind: "held", why, note: `Sandcastle held this: ${why}. Add the line, then \`sandcastle requeue\` it.` };
};
