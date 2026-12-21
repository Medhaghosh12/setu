export type VoiceLine = {
  id: string;
  speaker: "SETU" | "Receptionist";
  text: string;
};

// Display-only provider events. Never use browser transcripts as verified answers.
export function transcriptLine(
  lines: VoiceLine[],
  event: { source: string; event_id: number; message: string },
): VoiceLine[] {
  if (
    !["user", "ai"].includes(event.source) ||
    !Number.isSafeInteger(event.event_id) ||
    typeof event.message !== "string" ||
    !event.message.trim()
  )
    return lines;
  const line: VoiceLine = {
    id: event.source + ":" + event.event_id,
    speaker: event.source === "user" ? "Receptionist" : "SETU",
    text: event.message.slice(0, 4000),
  };
  const index = lines.findIndex((x) => x.id === line.id);
  if (index >= 0) return lines.map((x, i) => (i === index ? line : x));
  return [...lines, line].slice(-120);
}
