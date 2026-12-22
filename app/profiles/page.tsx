"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useIdentity } from "@/components/Identity";
import { Dialog } from "@/components/Site";
import { Field } from "@/components/Ui";
import LanguagePicker from "@/components/LanguagePicker";
import { languages, languageName } from "@/lib/languages";
import { api } from "@/lib/enquiry-client";
import { defaults } from "@/lib/demo";
import { saveDraft, storageError } from "@/lib/session";
import {
  blankPerson,
  coverages,
  displayPerson,
  maxPeople,
  ownerships,
  recipients,
  relations,
  validSettings,
  type Person,
  type CareRecord,
  type CareSettings,
} from "@/lib/care";
import "./profiles.css";

function Editor({ record, email }: { record: CareRecord; email?: string }) {
  const [saved, setSaved] = useState(record);
  const [editing, edit] = useState<Person>();
  const [removing, remove] = useState<Person>();
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [message, notify] = useState("");
  const { people, updates } = saved.settings;
  const existing = people.some((p) => p.id === editing?.id);
  function clear() {
    warn("");
    notify("");
  }
  function close() {
    if (!busy) {
      edit(undefined);
      remove(undefined);
      clear();
    }
  }
  async function commit(settings: CareSettings, note: string) {
    if (busy) return;
    settings = {
      ...settings,
      updateLanguage:
        settings.updateLanguage || saved.settings.updateLanguage || "English",
    };
    clear();
    if (!validSettings(settings)) {
      warn(
        "Use a short nickname with letters only. Give people with the same relationship different nicknames.",
      );
      return;
    }
    setBusy(true);
    try {
      const next = await api<CareRecord>({
        action: "saveProfiles",
        owner: saved.owner,
        revision: saved.revision,
        settings,
      });
      if (next.owner !== saved.owner || next.revision !== saved.revision + 1)
        throw Error("Reload to check your saved profiles.");
      setSaved(next);
      edit(undefined);
      remove(undefined);
      notify(note);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function start(p: Person) {
    if (
      !saveDraft({
        ...defaults,
        who: p.relation === "Myself" ? "Myself" : "Family member",
        personId: p.id,
        language: p.language,
        coverage: p.coverage,
        ownership: p.ownership,
        hospitalTypes:
          p.ownership === "Private first"
            ? ["Private"]
            : p.ownership === "Government / charitable first"
              ? ["Government", "Charitable"]
              : [],
      })
    ) {
      warn(storageError);
      return;
    }
    location.assign("/emergency/");
  }
  const feedback = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  return (
    <div className="people-layout">
      <section aria-labelledby="people-title">
        <div className="flex flex-wrap gap-4 items-center justify-between">
          <h2 id="people-title">My Care Profiles</h2>
          {people.length > 0 && people.length < maxPeople && (
            <button
              className="text-link"
              disabled={busy}
              onClick={() => {
                clear();
                edit(
                  blankPerson(
                    people.some((p) => p.relation === "Myself")
                      ? "Mother"
                      : "Myself",
                  ),
                );
              }}
            >
              <Plus size={18} />
              Add profile
            </button>
          )}
        </div>
        <p className="hint">
          Save your loved ones’ details for quicker access during emergencies.
          Each search starts with fresh emergency details.
        </p>
        {people.length === 0 && (
          <div className="people-empty">
            <UsersRound size={42} aria-hidden="true" />
            <h3>Save a family member’s details</h3>
            <p>
              Keep their health plan, preferred hospitals and language handy for
              your next search.
            </p>
            <button
              className="btn"
              disabled={busy}
              onClick={() => {
                clear();
                edit(blankPerson("Myself"));
              }}
            >
              Add profile <ArrowRight size={18} />
            </button>
          </div>
        )}
        {people.map((p) => (
          <article key={p.id} className="person-row">
            <UserRound aria-hidden="true" />
            <div>
              <h3>{displayPerson(p)}</h3>
              <p>{p.coverage || "No saved plan"}</p>
              <p className="hint">
                {p.ownership || "All facilities"} · {p.language}
              </p>
              <div className="person-actions">
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() => start(p)}
                >
                  Find care <ArrowRight size={17} />
                </button>
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() => {
                    clear();
                    edit({ ...p });
                  }}
                >
                  Edit
                </button>
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() => {
                    clear();
                    remove(p);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          </article>
        ))}
        {message && (
          <p role="status" className="person-note">
            {message}
          </p>
        )}
        {!editing && !removing && feedback}
      </section>
      <aside className="people-contact">
        <div className="eyebrow">Enquiry updates</div>
        <h3>How would you like to get updates?</h3>
        {email && <p>{email}</p>}
        <Field label="How would you like to get updates?">
          <select
            disabled={busy}
            value={updates}
            onChange={(e) =>
              void commit(
                { people, updates: e.target.value as CareSettings["updates"] },
                "Preference saved",
              )
            }
          >
            {recipients.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
        <div className="stack">
          <p>Preferred language for updates</p>
          <LanguagePicker
            channel="updates"
            label={saved.settings.updateLanguage || "English"}
            value={
              languages.find(
                (l) => l[1] === saved.settings.updateLanguage,
              )?.[0] || "en"
            }
            onChange={(code) => {
              if (!busy)
                void commit(
                  { ...saved.settings, updateLanguage: languageName(code) },
                  "Preference saved",
                );
            }}
          />
        </div>
        <p className="hint">
          This saves a preference only. Automatic WhatsApp and email delivery
          are not connected. Each recipient will need to opt in before automatic
          delivery.
        </p>
        <Link className="text-link" href="/wallet/">
          Open Health Wallet <ArrowRight size={17} />
        </Link>
      </aside>
      {editing && (
        <Dialog
          title={existing ? "Edit profile" : "Add a profile"}
          close={close}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const person = { ...editing, label: editing.label.trim() };
              void commit(
                {
                  people: existing
                    ? people.map((p) => (p.id === person.id ? person : p))
                    : [...people, person],
                  updates,
                },
                "Profile saved",
              );
            }}
          >
            <p className="hint">
              Use a nickname. Leave out policy numbers and phone numbers.
            </p>
            <Field label="Nickname · optional">
              <input
                autoComplete="off"
                maxLength={32}
                placeholder="e.g. Mum"
                value={editing.label}
                onChange={(e) => edit({ ...editing, label: e.target.value })}
              />
            </Field>
            <Field label="Relationship">
              <select
                value={editing.relation}
                onChange={(e) =>
                  edit({
                    ...editing,
                    relation: e.target.value as Person["relation"],
                  })
                }
              >
                {relations
                  .filter(
                    (r) =>
                      r !== "Myself" ||
                      !people.some(
                        (p) => p.relation === r && p.id !== editing.id,
                      ),
                  )
                  .map((r) => (
                    <option key={r}>{r}</option>
                  ))}
              </select>
            </Field>
            <Field label="Insurance plan">
              <select
                value={editing.coverage}
                onChange={(e) => edit({ ...editing, coverage: e.target.value })}
              >
                <option value="">No saved plan</option>
                {coverages.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Hospital preference">
              <select
                value={editing.ownership}
                onChange={(e) =>
                  edit({ ...editing, ownership: e.target.value })
                }
              >
                <option value="">All facilities</option>
                {ownerships.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Voice enquiry language">
              <select
                value={editing.language}
                onChange={(e) =>
                  edit({
                    ...editing,
                    language: e.target.value as Person["language"],
                  })
                }
              >
                <option>English</option>
                <option>Hindi</option>
              </select>
            </Field>
            {feedback}
            <button className="btn" disabled={busy}>
              {busy ? "Saving…" : "Save profile"}
            </button>
          </form>
        </Dialog>
      )}
      {removing && (
        <Dialog title="Remove profile?" close={close}>
          <p>
            Remove {displayPerson(removing)} from your account? Past saved
            enquiries and wallet documents will stay as they are.
          </p>
          {feedback}
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              void commit(
                { updates, people: people.filter((p) => p.id !== removing.id) },
                "Profile removed.",
              )
            }
          >
            Remove profile
          </button>
          <button className="text-link" disabled={busy} onClick={close}>
            Cancel
          </button>
        </Dialog>
      )}
    </div>
  );
}

export default function Profiles() {
  const user = useIdentity();
  const [record, setRecord] = useState<CareRecord>();
  const [error, warn] = useState("");
  useEffect(() => {
    if (!user) return;
    let active = true;
    void api<CareRecord>({ action: "profiles" })
      .then((r) => {
        if (r.owner !== user.id || !validSettings(r.settings))
          throw Error("Unable to open profiles.");
        if (active) setRecord(r);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);
  return (
    <div className="wrap people-page">
      <Link className="text-link" href="/enquiries/">
        <ArrowLeft size={17} /> Saved enquiries
      </Link>
      <h1>
        Profiles <span>&amp; preferences.</span>
      </h1>
      {user && record?.owner === user.id ? (
        <Editor key={user.id} record={record} email={user.email} />
      ) : user === null ? (
        <Link className="btn" href="/sign-in/">
          Sign in to manage profiles
        </Link>
      ) : error ? (
        <div className="stack">
          <p role="alert">{error}</p>
          <button className="text-link" onClick={() => location.reload()}>
            Retry
          </button>
        </div>
      ) : (
        <p role="status">Opening your profiles…</p>
      )}
    </div>
  );
}
