// Never expose raw provider diagnostics or treat a failed startup as completion.
export function voiceFailureMessage(details: unknown, agentReplied = false) {
  const d = details && typeof details === "object" ? details as Record<string, unknown> : {};
  if (d.reason === "user") return undefined;
  if (d.reason !== "error" && agentReplied) return undefined;
  const text = [d.message, d.closeReason].filter(v => typeof v === "string").join(" ");
  if (/credit|quota|balance|payment/i.test(text))
    return "ElevenLabs could not start the conversation because of an account usage limit. Check the ElevenLabs credit balance before retrying.";
  if (/not available|unavailable/i.test(text) || d.closeCode === 3000)
    return "ElevenLabs could not start the agent. Check its available credits and account status before retrying. No enquiry was completed.";
  return agentReplied
    ? "The voice connection failed. Only provider-verified answers can appear in the comparison."
    : "The voice connection ended before the agent spoke. No enquiry was completed. Check ElevenLabs credits and connection status before retrying.";
}
