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
          alt="Selected sample document"
        />
      )}
      <a className="text-link" download={file.name} href={url}>
        Download sample
      </a>
    </motion.div>
  );
}
export default function UploadScreen() {
  const router = useRouter();
  const [card, edit] = useState<CoverageCard>(sampleCard);
  const [fromSearch, from] = useState(false);
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const [blocked, block] = useState(false);
  const [newCard, isNew] = useState(true);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    from(params.get("from") === "search");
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
  const back = fromSearch ? "/emergency/preferences/" : "/wallet/";
  async function save() {
    if (!card.member.trim() || !card.scheme.trim() || !card.name.trim()) {
      warn("Complete all the sample details.");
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
      if (
        fromSearch &&
        !saveDraft({ ...loadDraft(), coverage: updated.scheme })
      ) {
        warn(storageError);
        return;
      }
      router.push(back);
    } catch {
      warn("Couldn’t save. Check available browser storage and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Intro
        tag="My health  ·  Local demo"
        title="Add your coverage document."
        copy="Use authorised sample documents only. Nothing is uploaded to a server."
      />
      <Workspace
        art="upload"
        title="Your information stays yours."
        copy="Preview a sample and review the details manually. OCR and official verification are unavailable in this demo."
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {!blocked && (
            <>
              <label className="field upload-target relative cursor-pointer !bg-lavender">
                <strong className="flex items-center gap-3">
                  <Upload size={20} />
                  {card.file ? "Replace health card" : "Add health card"}
                </strong>
                <span className="hint">PDF, JPG or PNG · Up to 5 MB</span>
                <input
                  aria-label="Choose sample file"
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
                      warn("Choose a non-empty PDF, JPG or PNG up to 5 MB.");
                      return;
                    }
                    warn("");
                    edit({ ...card, file });
                  }}
                />
              </label>
              {card.file && (
                <Preview
                  key={card.file.name + card.file.lastModified}
                  file={card.file}
                />
              )}
              <Field label="Document type">
                <select
                  value={card.type}
                  onChange={(e) => edit({ ...card, type: e.target.value })}
                >
                  <option>Government health card</option>
                  <option>Private insurance</option>
                </select>
              </Field>
              {textField("Beneficiary", "name")}
              {textField("Scheme or insurer", "scheme")}
              {textField("Member ID", "member")}
              <Status tone="pending">
                {card.id === "sample"
                  ? "Example details · Edit manually"
                  : "Verification pending"}
              </Status>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            {!blocked && (
              <button className="btn" disabled={busy}>
                {busy ? "Please wait…" : "Save reviewed information"}
              </button>
            )}
            <Link className="btn outline-btn" href={back}>
              {newCard ? "Skip" : "Back"}
            </Link>
          </div>
        </form>
      </Workspace>
    </>
  );
}
