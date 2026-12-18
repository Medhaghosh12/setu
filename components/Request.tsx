"use client";
import LocationField from "./LocationField";
import {
  coverages,
  ownerships,
  displayPerson,
  type CareRecord,
} from "@/lib/care";
import { useIdentity } from "./Identity";
import { api } from "@/lib/enquiry-client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, Intro, Workspace } from "./Ui";
import { defaults, type RequestData } from "@/lib/demo";
import { loadDraft, saveDraft, saveSearch, storageError } from "@/lib/session";
import { getCards } from "@/lib/wallet";

type Step = "location" | "context" | "preferences" | "caregiver";
const screens = {
  location: {
    title: "Where is care needed?",
    copy: "Share the patient’s location. Emergency search works without sign-in.",
    art: "location",
    side: "Care starts with location.",
    note: "Enter the patient’s address, even if you’re helping from another city.",
    tone: "mint",
    tag: "",
  },
  context: {
    title: "What’s happening?",
    copy: "Choose what you know. For a serious emergency, call 112 now. Don’t wait for SETU.",
    art: "services",
    side: "Only the essentials.",
    note: "Choose the closest description or select “Not sure”. SETU uses what you report and does not diagnose.",
    tone: "peach",
    tag: "02 / 03  ·  Emergency context",
  },
  preferences: {
    title: "Find care that fits your needs.",
    copy: "Timely, suitable care comes before cost in serious emergencies.",
    art: "preferences",
    side: "Coverage is optional.",
    note: "Your health information can help with enquiries, but isn’t required for emergency discovery.",
    tone: "lilac",
    tag: "03 / 03  ·  Your preferences",
  },
  caregiver: {
    title: "Be there, even when you’re not there.",
    copy: "Start a request on behalf of someone in another city.",
    art: "caregiver",
    side: "Distance shouldn’t mean disconnection.",
    note: "Use the patient’s location. Search by area, city or PIN.",
    tone: "peach",
    tag: "Care from afar",
  },
};
export default function Request({ step }: { step: Step }) {
  const router = useRouter();
  const remote = step === "caregiver";
  const location = step === "location";
  const context = step === "context";
  const prefs = step === "preferences";
  const config = screens[step];
  const [data, setData] = useState(defaults);
  const user = useIdentity();
  const [profiles, setProfiles] = useState<CareRecord>();
  const [profileError, profileWarning] = useState(false);
  const people =
    profiles && profiles.owner === user?.id
      ? profiles.settings.people.filter(
          (p) => !remote || p.relation !== "Myself",
        )
      : [];
  useEffect(() => {
    if (!data.personId || (!location && !remote) || user === undefined) return;
    if (user && profiles?.owner !== user.id && !profileError) return;
    if (!people.some((p) => p.id === data.personId)) {
      setData((prev) => ({
        ...defaults,
        location: prev.location,
        remote,
        who: remote ? "Family member" : "",
      }));
    }
  }, [user, profiles, profileError, data.personId, location, remote]);
  useEffect(() => {
    if (!user || (!location && !remote)) return;
    let active = true;
    profileWarning(false);
    void api<CareRecord>({ action: "profiles" })
      .then((record) => {
        if (record.owner !== user.id || !Array.isArray(record.settings?.people))
          throw Error();
        if (active) setProfiles(record);
      })
      .catch(() => {
        if (active) profileWarning(true);
      });
    return () => {
      active = false;
    };
  }, [user?.id, location, remote]);
  const [maps, setMaps] = useState<boolean>();
  useEffect(() => {
    if (!location && !remote) return;
    const controller = new AbortController();
    fetch("/api/discovery", {
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        if (!controller.signal.aborted) setMaps(v?.maps === true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMaps(false);
      });
    return () => controller.abort();
  }, [location, remote]);
  const [simulation, setSimulation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wallet, setWallet] = useState<string[]>([]);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    const draft = loadDraft();
    if (location || remote) {
      setData(
        draft.remote === remote && (draft.location || draft.personId)
          ? draft
          : {
              ...defaults,
              remote,
              who: remote ? "Family member" : "",
              location: "",
            },
      );
    } else setData(draft);
    if (remote || prefs)
      getCards()
        .then((cards) => setWallet(cards.map((c) => c.scheme)))
        .catch(() =>
          setWarning(
            "Saved cards are unavailable. You can still search without insurance.",
          ),
        );
  }, [remote, location, prefs]);
  function update(key: keyof RequestData, value: string) {
    setData((prev) => ({ ...prev, [key]: value }));
    setError("");
  }
  function select(
    label: string,
    key: Exclude<keyof RequestData, "remote">,
    placeholder: string,
    options: string[],
    required = false,
  ) {
    return (
      <Field label={label}>
        <select
          value={data[key]}
          required={required}
          onChange={(e) => update(key, e.target.value)}
        >
          <option value="">{placeholder}</option>
          {options.map((v) => (
            <option key={v} value={v}>
              {v}
              {key === "coverage" && wallet.includes(v) ? " · saved" : ""}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  function locate() {
    if (!navigator.geolocation) {
      setError("Location is unavailable. Enter an address instead.");
      return;
    }
    setBusy(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        update(
          "location",
          coords.latitude.toFixed(4) + ", " + coords.longitude.toFixed(4),
        );
        setBusy(false);
      },
      () => {
        setError(
          "Couldn’t access your location. Enter the patient’s address instead.",
        );
        setBusy(false);
      },
      { timeout: 8000, maximumAge: 60000 },
    );
  }
  function advance(skip = false) {
    const next = {
      ...data,
      location: data.location.trim(),
      coverage: skip ? "" : data.coverage,
    };
    if (!next.location) {
      setError("Enter the patient’s location first.");
      return;
    }
    if (next.location.length < 3) {
      setError("Enter an area and city or a six-digit PIN.");
      return;
    }
    if (!saveDraft(next)) {
      setError(storageError);
      return;
    }
    if (location || context) {
      router.push(location ? "/emergency/context/" : "/emergency/preferences/");
      return;
    }
    if (!simulation) {
      try {
        sessionStorage.removeItem("setu.search.v1");
      } catch {
        setError(storageError);
        return;
      }
      router.push("/search/discover/");
      return;
    }
    if (!saveSearch({ request: next, started: 0, selected: [] })) {
      setError(storageError);
      return;
    }
    router.push("/search/progress/");
  }
  const selectedPerson = people.find((p) => p.id === data.personId);
  const who = (
    <>
      <Field label={remote ? "Patient" : "Who needs help?"}>
        <select
          required
          value={selectedPerson?.id ?? data.who}
          onChange={(e) => {
            const choice = e.target.value;
            const p = people.find((person) => person.id === choice);
            setData((prev) => ({
              ...defaults,
              remote,
              location: prev.location,
              who: p
                ? p.relation === "Myself"
                  ? "Myself"
                  : "Family member"
                : choice,
              personId: p?.id,
              language: p?.language,
              coverage: p?.coverage ?? "",
              ownership: p?.ownership ?? "",
            }));
            setError("");
          }}
        >
          <option value="">
            {remote
              ? "Select a person"
              : "Myself / family member / someone else"}
          </option>
          {people.length > 0 && (
            <optgroup label="Saved profiles">
              {people.map((p) => (
                <option value={p.id} key={p.id}>
                  {displayPerson(p)} · {p.coverage || "No plan"}
                </option>
              ))}
            </optgroup>
          )}
          {!remote && <option>Myself</option>}
          <option>Family member</option>
          <option>Someone else</option>
        </select>
      </Field>
      {selectedPerson && (
        <p className="hint">
          Using {data.coverage || "no insurance"} ·{" "}
          {data.ownership || "all facilities"} · {data.language} opening. You
          can change these for this search.
        </p>
      )}
      {profileError && (
        <p className="hint">
          Saved profiles couldn’t load. You can still fill in the form.
        </p>
      )}
      {user && (
        <Link className="text-link" href="/profiles/">
          Manage profiles
        </Link>
      )}
    </>
  );
  return (
    <>
      <Intro {...config} />
      <Workspace
        art={config.art}
        tone={config.tone}
        title={config.side}
        copy={config.note}
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            advance();
          }}
        >
          {remote && who}
          {(location || remote) && (
            <LocationField
              maps={maps}
              value={data.location}
              change={(value) => update("location", value)}
              example={remote ? "Kolkata, West Bengal" : "Bellandur, Bengaluru"}
            />
          )}
          {location && (
            <>
              {maps && (
                <button
                  className="btn outline-btn locate"
                  type="button"
                  disabled={busy}
                  onClick={locate}
                >
                  {busy ? "Locating…" : "Use current location"}
                </button>
              )}
              {who}
            </>
          )}
          {(remote || prefs) && (
            <>
              {select(
                "Health coverage",
                "coverage",
                "Select a plan or skip",
                Array.from(
                  new Set(
                    [...wallet, ...coverages, data.coverage].filter(Boolean),
                  ),
                ),
              )}
              {warning && <p className="hint">{warning}</p>}
            </>
          )}
          {(context || remote) &&
            select(
              "Emergency context",
              "context",
              "Select a description",
              [
                "Road accident",
                "Injury",
                "Chest pain",
                "Breathing difficulty",
                "Possible stroke",
                "Other emergency",
                "Not sure",
              ],
              true,
            )}
          {context && (
            <>
              {select("Bed type · optional", "bed", "No specific requirement", [
                "ICU bed",
                "General bed",
                "Paediatric bed",
              ])}
              <Field label="Preferred maximum deposit · optional">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Amount in ₹"
                  min={0}
                  max={10000000}
                  value={data.budget}
                  onChange={(e) => update("budget", e.target.value)}
                />
              </Field>
            </>
          )}
          {(prefs || remote) && (
            <>
              {select(
                "Hospital preference",
                "ownership",
                "All facilities",
                ownerships,
              )}
              {select(
                "Required specialty",
                "specialty",
                "No specific requirement",
                [
                  "Trauma care",
                  "Cardiology",
                  "Neurology",
                  "Paediatrics",
                  "Orthopaedics",
                  "Obstetrics",
                ],
              )}
            </>
          )}
          {(prefs || remote) && (
            <fieldset className="search-mode">
              <legend>Search mode</legend>
              <label>
                <input
                  type="radio"
                  name="mode"
                  checked={!simulation}
                  onChange={() => setSimulation(false)}
                />{" "}
                Hospital discovery
              </label>
              <label>
                <input
                  type="radio"
                  name="mode"
                  checked={simulation}
                  onChange={() => setSimulation(true)}
                />{" "}
                Simulated enquiries
              </label>
              <p className="hint">
                {simulation
                  ? "Fictional hospitals and responses. No calls are made."
                  : "Search real listings. Only the location, recognised plan and ownership preference are sent to SETU. No calls are made."}
              </p>
            </fieldset>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="btn" disabled={busy}>
            {prefs
              ? "Find hospitals →"
              : remote
                ? "Start request →"
                : "Continue →"}
          </button>
          {prefs && (
            <button
              className="btn outline-btn"
              type="button"
              onClick={() => advance(true)}
            >
              Continue without insurance
            </button>
          )}
          {(prefs || context) && (
            <div className="flex flex-wrap gap-x-5">
              {(prefs || context) && (
                <Link
                  className="text-link"
                  href={prefs ? "/emergency/context/" : "/emergency/"}
                >
                  ← Back
                </Link>
              )}
              {prefs && (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    if (saveDraft(data))
                      router.push("/wallet/upload/?from=search");
                    else setError(storageError);
                  }}
                >
                  Add sample coverage card
                </button>
              )}
            </div>
          )}
          <p className="hint">
            Use sample details only. For a life-threatening emergency, call 112
            now.
          </p>
        </form>
      </Workspace>
    </>
  );
}
