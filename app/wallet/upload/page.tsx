"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Upload } from "lucide-react";
import { Field, Intro, Workspace, Status } from "@/components/Ui";
import {
  getCards,
  sampleCard,
  saveCard,
  type CoverageCard,
} from "@/lib/wallet";
import { loadDraft, saveDraft, storageError } from "@/lib/session";

function Preview({ file }: { file: File }) {
  const reduced = useReducedMotion();
  const [url, setUrl] = useState("");
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  if (!url) return null;
  return (
    <motion.div
      className="card"
      initial={reduced ? false : { y: 8, opacity: 0.4 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <strong role="status">{file.name}</strong>
      {file.type === "application/pdf" ? (
        <object
          data={url}
          type="application/pdf"
          height="320"
          aria-label="PDF preview"
          className="w-full"
        >
          PDF preview unavailable
        </object>
      ) : (
        <img
          className="max-h-64 object-contain"
          src={url}
          alt="Selected document"
        />
      )}
      <a className="text-link" download={file.name} href={url}>
        Download document
      </a>
    </motion.div>
  );
}
export default function UploadScreen() {
  const router = useRouter();
  const [card, edit] = useState<CoverageCard>(sampleCard);
  const [fromSearch, from] = useState(false);
  const [chatReturn, setChatReturn] = useState("");
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const [blocked, block] = useState(false);
  const [newCard, isNew] = useState(true);
  const [practiceOnly, confirmPractice] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    from(params.get("from") === "search");
    if (params.get("from") === "chat")
      try {
        const path = sessionStorage.getItem("setu.ask.route") || "/";
        if (path.startsWith("/") && !path.startsWith("//")) setChatReturn(path);
      } catch {}
    const id = params.get("card");
    if (!id) return;
    isNew(false);
    if (id === "sample") return;
    setBusy(true);
    getCards()
      .then((cards) => {
        const found = cards.find((c) => c.id === id);
        if (found) edit(found);
        else {
          warn("This document is no longer in your wallet.");
          block(true);
        }
      })
      .catch(() => {
        warn("Unable to open the document in this browser.");
        block(true);
      })
      .finally(() => setBusy(false));
  }, []);
  function textField(label: string, key: "member" | "name" | "scheme") {
    return (
      <Field label={label}>
        <input
          required
          maxLength={80}
          value={card[key]}
          onChange={(e) => edit({ ...card, [key]: e.target.value })}
        />
      </Field>
    );
  }
  const back =
    chatReturn ||
    (fromSearch
      ? loadDraft().remote
        ? "/caregiver/"
        : "/emergency/preferences/"
      : "/wallet/");
  async function save() {
    if (
      !card.type ||
      !card.member.trim() ||
      !card.scheme.trim() ||
      !card.name.trim()
    ) {
      warn("Enter the name, provider and card or policy number.");
      return;
    }
    setBusy(true);
    try {
      const updated = {
        ...card,
        id: card.id === "sample" ? crypto.randomUUID() : card.id,
        scheme: card.scheme.trim(),
      };
      await saveCard(updated);
      edit(updated);
      if (fromSearch && !saveDraft(loadDraft())) {
        warn(storageError);
        return;
      }
      router.push(back);
    } catch {
      warn("We couldn’t save this document. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Intro
        tag="MY HEALTH"
        title="Add a health card or insurance policy"
        copy="Use made-up details only. Please don’t add personal health records here."
      />
      <Workspace
        art="upload"
        title="Your information stays yours."
        copy="Enter the details manually and review before saving."
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {!blocked && (
            <label className="choice-card">
              <input
                type="checkbox"
                checked={practiceOnly}
                onChange={(e) => confirmPractice(e.target.checked)}
              />
              <span>
                I’ll only add fictional documents and made-up details. This
                wallet stores information in this browser, without account
                synchronisation.
              </span>
            </label>
          )}
          {!blocked && practiceOnly && (
            <>
              <label className="field upload-target relative cursor-pointer !bg-lavender">
                <strong className="flex items-center gap-3">
                  <Upload size={20} />
                  {card.file ? "Replace file" : "Choose a file"}
                </strong>
                <span className="hint">PDF, JPG or PNG, up to 5 MB</span>
                <input
                  aria-label="Choose a file"
                  type="file"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => {
                    const file = e.currentTarget.files?.[0];
                    e.currentTarget.value = "";
                    if (!file) return;
                    if (
                      !["image/jpeg", "image/png", "application/pdf"].includes(
                        file.type,
                      ) ||
                      !file.size ||
                      file.size > 5 * 1024 * 1024
                    ) {
                      warn(
                        file.size > 5 * 1024 * 1024
                          ? "Choose a file of 5 MB or less."
                          : "Choose a PDF, JPG or PNG file.",
                      );
                      return;
                    }
                    warn("");
                    edit({ ...card, file });
                  }}
                />
              </label>
              {card.file && (
                <>
                  <Preview
                    key={card.file.name + card.file.lastModified}
                    file={card.file}
                  />
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => edit({ ...card, file: undefined })}
                  >
                    Remove file
                  </button>
                </>
              )}
              <Field label="Document type">
                <select
                  value={card.type}
                  onChange={(e) => edit({ ...card, type: e.target.value })}
                >
                  <option value="">Select document type</option>
                  <option>Government health card</option>
                  <option>Private health insurance</option>
                  {card.type === "Private insurance" && (
                    <option>Private insurance</option>
                  )}
                  <option>Employer-provided health insurance</option>
                  <option>Other</option>
                </select>
              </Field>
              {textField(
                card.type === "Government health card"
                  ? "Name on health card"
                  : "Policyholder name",
                "name",
              )}
              {textField(
                card.type === "Government health card"
                  ? "Scheme name"
                  : "Insurance company",
                "scheme",
              )}
              {textField(
                card.type === "Government health card"
                  ? "Card number"
                  : "Policy number",
                "member",
              )}
              <Field label="Member ID (optional)">
                <input
                  value={card.memberId || ""}
                  maxLength={80}
                  onChange={(e) => edit({ ...card, memberId: e.target.value })}
                />
              </Field>
              <Field label="Expiry date (optional)">
                <input
                  type="date"
                  value={card.expiry || ""}
                  onChange={(e) => edit({ ...card, expiry: e.target.value })}
                />
              </Field>
              <p className="hint">
                Enter the details as they appear on the document.
              </p>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            {!blocked && (
              <button className="btn" disabled={busy || !practiceOnly}>
                {busy ? "Please wait…" : "Save to Health Wallet"}
              </button>
            )}
            <Link className="btn outline-btn" href={back}>
              {newCard ? "Skip for now" : "Back"}
            </Link>
          </div>
        </form>
      </Workspace>
    </>
  );
}
