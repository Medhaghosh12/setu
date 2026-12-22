"use client";
import Link from "next/link";
import { useState } from "react";
import { useIdentity } from "./Identity";
import { Field } from "./Ui";
import type { Receipt } from "@/lib/enquiries";
import { api } from "@/lib/enquiry-client";
import type { RequestData } from "@/lib/demo";

export function SaveShortlist({
  receipt,
  draft,
  refresh,
}: {
  receipt?: Receipt;
  draft: RequestData;
  refresh?: () => void;
}) {
  const user = useIdentity();
  const [language, choose] = useState(draft.language ?? "English");
  const [busy, pending] = useState(false);
  const [error, warn] = useState("");
  if (user === undefined) return null;
  if (!user)
    return (
      <div className="stack border-t border-line pt-5">
        <h3>Try a hospital conversation</h3>
        <p className="hint">
          Answer as the receptionist to hear what SETU would ask. No hospital is
          called.
        </p>
        <Link
          className="btn outline-btn"
          href="/sign-in/?next=%2Fsearch%2Fdiscover%2F"
        >
          Sign in to practise
        </Link>
      </div>
    );
  if (!receipt)
    return (
      <div className="stack">
        <p className="hint">
          This search could not be prepared for saving. You can still compare
          listings.
        </p>
        {refresh && (
          <button className="btn outline-btn" onClick={refresh}>
            Retry shortlist preparation
          </button>
        )}
      </div>
    );
  const { context, specialty, bed, coverage } = draft;
  return (
    <div className="stack border-t border-line pt-5">
      <h3>Try a hospital conversation</h3>
      <p className="hint">
        Answer as the receptionist to hear what SETU would ask. No hospital is
        called. Saving this enquiry adds the patient details to your account;
        voice practice excludes their name and age.
      </p>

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
                emergencies: draft.emergencies,
                emergencyDetail: draft.emergencyDetail,
                support: draft.support,
                bloodGroup: draft.bloodGroup,
                hospitalTypes: draft.hospitalTypes,
                budget: draft.budget,
                patientName: draft.patientName?.trim(),
                patientAge: draft.patientAge,
                coverageCategory: draft.coverageCategory,
                context,
                specialty,
                bed,
                coverage,
                language,
              },
              receipt,
            });
            location.assign(
              "/enquiries/?request=" + encodeURIComponent(id) + "&voice=1",
            );
          } catch (e) {
            warn((e as Error).message);
            pending(false);
          }
        }}
      >
        {busy ? "Saving…" : "Review practice case"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
