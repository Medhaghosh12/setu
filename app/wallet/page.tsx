"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Intro, Workspace, Status } from "@/components/Ui";
import { Dialog } from "@/components/Site";
import {
  deleteCard,
  getCards,
  sampleCard,
  type CoverageCard,
} from "@/lib/wallet";
import { loadDraft, saveDraft } from "@/lib/session";

export default function Wallet() {
  const [cards, setCards] = useState<CoverageCard[]>();
  const [remove, ask] = useState<CoverageCard>();
  const [error, setError] = useState("");
  const [people, show] = useState(false);
  useEffect(() => {
    getCards()
      .then(setCards)
      .catch(() => {
        setCards([]);
        setError("Local storage is unavailable. Check browser permissions.");
      });
  }, []);
  async function confirmDelete(card: CoverageCard) {
    try {
      await deleteCard(card.id);
      const remaining = cards?.filter((c) => c.id !== card.id);
      setCards(remaining);
      const draft = loadDraft();
      if (
        draft.coverage === card.scheme &&
        !remaining?.some((c) => c.scheme === card.scheme)
      )
        saveDraft({ ...draft, coverage: "" });
    } catch {
      setError("Could not delete this sample. Try again.");
    }
    ask(undefined);
  }
  return (
    <>
      <Intro
        tag="My health"
        title="Everything in one place."
        copy="Manage sample profiles and health coverage documents on this device."
      />
      <Workspace
        title="Be prepared, not burdened."
        copy="Sample documents stay in this browser. Anyone using this browser profile can see them. Never add real patient records."
        tone="lilac"
        art="wallet"
      >
        {!cards && <p role="status">Opening wallet…</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {cards &&
          (cards.length ? cards : [sampleCard]).map((c) => (
            <article className="card" key={c.id}>
              <h3>{c.scheme}</h3>
              <p className="hint">
                {c.id === "sample"
                  ? "Example card · Not saved"
                  : (c.file?.name || c.type) + " · Saved on this device"}
              </p>
              <Status tone="pending">Verification pending</Status>
              <div>
                <p>Beneficiary: {c.name}</p>
                <p>Member ID: {c.member}</p>
                <p>Official eligibility: Not verified</p>
              </div>
              <div className="form-actions">
                <Link
                  className="btn outline-btn"
                  href={"/wallet/upload/?card=" + encodeURIComponent(c.id)}
                >
                  Review details
                </Link>
                {c.id !== "sample" && (
                  <button className="text-link" onClick={() => ask(c)}>
                    Delete
                  </button>
                )}
              </div>
            </article>
          ))}
        <Link className="btn" href="/wallet/upload/">
          Add health document →
        </Link>
        <button className="btn outline-btn" onClick={() => show(true)}>
          Manage family profiles
        </button>
        <Link className="text-link" href="/emergency/">
          Find emergency care →
        </Link>
        {remove && (
          <Dialog title="Delete this document?" close={() => ask(undefined)}>
            <p>
              This removes the {remove.scheme} sample and its details from this
              browser.
            </p>
            <button
              className="btn danger"
              onClick={() => confirmDelete(remove)}
            >
              Delete sample
            </button>
            <button className="text-link" onClick={() => ask(undefined)}>
              Cancel
            </button>
          </Dialog>
        )}
        {people && (
          <Dialog title="Family profiles" close={() => show(false)}>
            <p>
              Each saved sample card includes a beneficiary. Select a name to
              update their details.
            </p>
            {cards?.map((c) => (
              <Link
                className="text-link"
                key={c.id}
                href={"/wallet/upload/?card=" + c.id}
              >
                {c.name} · {c.scheme} →
              </Link>
            ))}
            <Link className="btn" href="/wallet/upload/">
              Add sample beneficiary
            </Link>
          </Dialog>
        )}
      </Workspace>
    </>
  );
}
