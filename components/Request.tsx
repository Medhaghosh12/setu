"use client";
import SpecialtyPicker from "./SpecialtyPicker";
import CoveragePicker from "./CoveragePicker";
import DictateButton from "./DictateButton";
import ChoiceGroup from "./ChoiceGroup";
import {
  emergencies,
  wards,
  supports,
  bloodGroups,
  hospitalTypes,
  specialists,
} from "@/lib/request-options";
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
import { validPatientDetails } from "@/lib/patient-details";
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
    copy: "Select what best describes the patient’s condition.",
    art: "services",
    side: "Only the essentials.",
    note: "Choose the closest description or select “Not sure”. SETU uses what you report and does not diagnose.",
    tone: "peach",
    tag: "02 / 03  ·  Emergency context",
  },
  preferences: {
    title: "Hospital preferences",
    copy: "Choose your health coverage, preferred hospital type and specialist, if needed.",
    art: "preferences",
    side: "Health coverage is optional.",
    note: "Find nearby hospitals with or without a health card or insurance.",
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
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (hydrated) saveDraft(data);
  }, [data, hydrated]);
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
    setHydrated(true);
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
    if (!validPatientDetails(data)) {
      setError(
        "Enter a patient name using letters and an age in whole years between 0 and 120, or leave these optional fields blank.",
      );
      return;
    }
    if (context && !(data.emergencies?.length || data.context)) {
      setError("Select an emergency type or Not sure.");
      return;
    }
    const next = {
      ...data,
      location: data.location.trim(),
      coverage: skip ? "" : data.coverage,
    };
    if (location && !next.who) {
      setError("Select who needs care.");
      return;
    }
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
        sessionStorage.setItem("setu.voice.flow", "top-two");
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
      <ChoiceGroup
        label="Who needs care?"
        options={["Myself", "Family or friend", "Someone else"]}
        value={data.who ? [data.who] : []}
        onChange={(values) =>
          setData({
            ...data,
            who: values[0] || "",
            personId: undefined,
            patientName: values[0] === data.who ? data.patientName : undefined,
            patientAge: values[0] === data.who ? data.patientAge : undefined,
          })
        }
      />
      {people.length > 0 && (
        <Field label="Use a saved profile (Optional)">
          <select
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
      )}
      <fieldset className="stack choice-group">
        <legend>Patient details (Optional)</legend>
        <Field label="Patient name (Optional)">
          <input
            autoComplete="off"
            maxLength={100}
            value={data.patientName || ""}
            onChange={(e) => setData({ ...data, patientName: e.target.value })}
          />
        </Field>
        <Field label="Patient age in years (Optional)">
          <input
            type="number"
            min={0}
            max={120}
            step={1}
            inputMode="numeric"
            value={data.patientAge ?? ""}
            onChange={(e) =>
              setData({
                ...data,
                patientAge:
                  e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          />
        </Field>
        <p className="hint">
          These details are optional. When you save an enquiry, they are stored
          in your account and shared with ElevenLabs for the voice conversation.
          The agent may state them only if the hospital asks. Use fictional
          details for this practice flow.
        </p>
      </fieldset>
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
          {(remote || location) && who}
          {(location || remote) && (
            <LocationField
              label={
                data.who === "Myself" ? "Your location" : "Patient’s location"
              }
              maps={maps}
              value={data.location}
              change={(value) => update("location", value)}
              example={remote ? "Kolkata, West Bengal" : undefined}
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
                  {busy ? "Locating…" : "Use my current location"}
                </button>
              )}
            </>
          )}
          {(remote || prefs) && (
            <>
              <CoveragePicker
                value={data.coverage}
                onChange={(text) => update("coverage", text)}
                saved={wallet}
              />
              <Link
                className="text-link"
                href="/wallet/upload/?from=search"
                onClick={() => saveDraft(data)}
              >
                + Add health card or insurance
              </Link>
              {warning && <p className="hint">{warning}</p>}
            </>
          )}
          {(context || remote) && (
            <>
              <ChoiceGroup
                label="Type of emergency"
                options={emergencies.slice(0, 10)}
                value={data.emergencies || (data.context ? [data.context] : [])}
                multiple
                required
                onChange={(values) =>
                  setData((prev) => ({
                    ...prev,
                    emergencies: values,
                    context: values[0] || "",
                    emergencyDetail: values.includes("Other")
                      ? prev.emergencyDetail
                      : "",
                  }))
                }
              />
              <details>
                <summary>More emergencies</summary>
                <ChoiceGroup
                  label="Additional emergency types"
                  options={emergencies.slice(10)}
                  value={data.emergencies || []}
                  multiple
                  onChange={(values) =>
                    setData((prev) => ({
                      ...prev,
                      emergencies: [
                        ...(prev.emergencies || []).filter(
                          (x) => !emergencies.slice(10).includes(x),
                        ),
                        ...values.filter((x) =>
                          emergencies.slice(10).includes(x),
                        ),
                      ],
                      context: values[0] || prev.context,
                    }))
                  }
                />
              </details>
              {data.emergencies?.includes("Other") && (
                <Field label="Describe the emergency">
                  <textarea
                    maxLength={300}
                    value={data.emergencyDetail || ""}
                    onChange={(e) =>
                      setData({ ...data, emergencyDetail: e.target.value })
                    }
                    placeholder="Tell us what's happening in a few words…"
                  />
                  <DictateButton
                    onText={(text) =>
                      setData({ ...data, emergencyDetail: text.slice(0, 300) })
                    }
                  />
                </Field>
              )}
              <ChoiceGroup
                label="Bed or ward required (Optional)"
                options={wards}
                value={data.bed ? [data.bed] : []}
                onChange={(values) => update("bed", values[0] || "")}
              />
              <p className="hint">Skip this if you're unsure.</p>
              <ChoiceGroup
                label="Additional support (Optional)"
                options={supports}
                multiple
                value={data.support || []}
                onChange={(values) =>
                  setData({
                    ...data,
                    support: values,
                    bloodGroup: values.includes("Blood availability")
                      ? data.bloodGroup
                      : "",
                  })
                }
              />
              {data.support?.includes("Blood availability") && (
                <ChoiceGroup
                  label="Blood group (Optional)"
                  options={bloodGroups}
                  value={data.bloodGroup ? [data.bloodGroup] : []}
                  onChange={(values) =>
                    setData({ ...data, bloodGroup: values[0] || "" })
                  }
                />
              )}
            </>
          )}
          {(prefs || remote) && (
            <>
              <ChoiceGroup
                label="Which hospitals do you prefer?"
                options={["All hospitals", ...hospitalTypes]}
                multiple
                value={
                  data.hospitalTypes?.length
                    ? data.hospitalTypes
                    : ["All hospitals"]
                }
                onChange={(values) => {
                  const old = data.hospitalTypes?.length
                    ? data.hospitalTypes
                    : ["All hospitals"];
                  const added = values.find((x) => !old.includes(x));
                  const types =
                    added === "All hospitals"
                      ? []
                      : values.filter((x) => x !== "All hospitals");
                  setData({
                    ...data,
                    hospitalTypes: types,
                    ownership: types.join("|"),
                    budget:
                      types.length === 1 && types[0] === "Government"
                        ? ""
                        : data.budget,
                  });
                }}
              />
              <SpecialtyPicker
                value={data.specialty}
                onChange={(value) => update("specialty", value)}
              />
              {!(
                (data.hospitalTypes || []).length === 1 &&
                data.hospitalTypes?.[0] === "Government"
              ) && (
                <>
                  <ChoiceGroup
                    label="How much can you pay upfront? (Optional)"
                    options={[
                      "₹0 · No upfront payment",
                      "Up to ₹10,000",
                      "Up to ₹25,000",
                      "Up to ₹50,000",
                      "Up to ₹1,00,000",
                      "No budget limit",
                    ]}
                    value={
                      data.budget
                        ? [
                            (
                              {
                                "0": "₹0 · No upfront payment",
                                "10000": "Up to ₹10,000",
                                "25000": "Up to ₹25,000",
                                "50000": "Up to ₹50,000",
                                "100000": "Up to ₹1,00,000",
                                unlimited: "No budget limit",
                              } as Record<string, string>
                            )[data.budget] || data.budget,
                          ]
                        : []
                    }
                    onChange={(values) =>
                      update(
                        "budget",
                        (
                          {
                            "₹0 · No upfront payment": "0",
                            "Up to ₹10,000": "10000",
                            "Up to ₹25,000": "25000",
                            "Up to ₹50,000": "50000",
                            "Up to ₹1,00,000": "100000",
                            "No budget limit": "unlimited",
                          } as Record<string, string>
                        )[values[0]] || "",
                      )
                    }
                  />
                  {data.budget && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => update("budget", "")}
                    >
                      Clear deposit preference
                    </button>
                  )}
                </>
              )}
            </>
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
            </div>
          )}
          {location && (
            <p className="hint">
              For a life-threatening emergency,{" "}
              <a href="tel:112">call 112 now</a>.
            </p>
          )}
        </form>
      </Workspace>
    </>
  );
}
