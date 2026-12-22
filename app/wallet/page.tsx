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
      setError("Could not delete this document. Try again.");
    }
    ask(undefined);
  }
  return (
    <>
      <Intro
        tag="My health"
        title="Health Wallet"
        copy="Keep health cards and insurance details together."
      />
      <Workspace
        title="Be prepared, not burdened."
        copy="Documents stay in this browser. Anyone using this browser profile can see them. Please don’t add personal health records here."
        tone="lilac"
        art="wallet"
      >
        {!cards && <p role="status">Opening Health Wallet…</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {cards?.length === 0 && <p>No health cards or policies saved yet.</p>}
        {cards &&
          cards.map((c) => (
            <article className="card" key={c.id}>
              <h3>{c.scheme}</h3>
              <p className="hint">
                {c.id === "sample"
                  ? "Example card · Not saved"
                  : (c.file?.name || c.type) + " · Saved on this device"}
              </p>
              <Status tone="pending">Not verified</Status>
              <div>
                <p>Beneficiary: {c.name}</p>
                <p>Card or policy number: ••••{c.member.slice(-4)}</p>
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
                    Remove
                  </button>
                )}
              </div>
            </article>
          ))}
        <Link className="btn" href="/wallet/upload/">
          Add a document
        </Link>
        <button className="btn outline-btn" onClick={() => show(true)}>
          Manage profiles
        </button>
        <Link className="text-link" href="/emergency/">
          Find emergency care
        </Link>
        {remove && (
          <Dialog title="Remove this document?" close={() => ask(undefined)}>
            <p>
              This removes the {remove.scheme} document and its details from
              this browser.
            </p>
            <button
              className="btn danger"
              onClick={() => confirmDelete(remove)}
            >
              Remove document
            </button>
            <button className="text-link" onClick={() => ask(undefined)}>
              Cancel
            </button>
          </Dialog>
        )}
        {people && (
          <Dialog title="Family profiles" close={() => show(false)}>
            <p>
              Each saved card includes an insured person. Select a name to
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
              Add health card or insurance
            </Link>
          </Dialog>
        )}
      </Workspace>
    </>
  );
}
