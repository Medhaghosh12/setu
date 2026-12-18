"use client";
import Link from "next/link";
import { useState } from "react";
import { useIdentity } from "./Identity";
import { Field } from "./Ui";
import type { Receipt } from "@/lib/enquiries";
import { api } from "@/lib/enquiry-client";
import type { RequestData } from "@/lib/demo";
import { plans } from "@/lib/discovery/types";

export function SaveShortlist({
  receipt,
  draft,
}: {
  receipt?: Receipt;
  draft: RequestData;
}) {
  const user = useIdentity();
  const [language, choose] = useState(draft.language ?? "English");
  const [busy, pending] = useState(false);
  const [error, warn] = useState("");
  if (user === undefined) return null;
  if (!user)
    return (
      <Link className="text-link" href="/sign-in/">
        Sign in to save future searches →
      </Link>
    );
  if (!receipt)
    return (
      <p className="hint">
        Saving is unavailable for this search. You can still compare listings.
      </p>
    );
  const { context, specialty, bed, coverage } = draft;
  const plan = [...plans, "Private insurance"].includes(coverage)
    ? coverage
    : "";
  return (
    <div className="stack border-t border-line pt-5">
      <h3>Save for a demo enquiry</h3>
      <p className="hint">
        Save these listings and the selected fictional care preferences to your
        account. Your exact location and wallet files stay out of the saved
        request. Saving won’t make a call.
      </p>
      {coverage && !plan && (
        <p className="hint">Your custom coverage label will be omitted.</p>
      )}
      <Field label="Opening language">
        <select
          value={language}
          onChange={(e) =>
            choose(e.target.value === "Hindi" ? "Hindi" : "English")
          }
        >
          <option>English</option>
          <option>Hindi</option>
        </select>
      </Field>
      <button
        className="btn"
        disabled={busy}
        onClick={async () => {
          pending(true);
          warn("");
          try {
            const { id } = await api<{ id: string }>({
              action: "save",
              preferences: {
                context,
                specialty,
                bed,
                coverage: plan,
                language,
              },
              receipt,
            });
            location.assign("/enquiries/?request=" + encodeURIComponent(id));
          } catch (e) {
            warn((e as Error).message);
            pending(false);
          }
        }}
      >
        {busy ? "Saving…" : "Save shortlist"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
