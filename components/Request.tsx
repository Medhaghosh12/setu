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
    tag: "Step 1 of 3 · Location",
  },
  context: {
    title: "What’s happening?",
    copy: "Select what best describes the patient’s condition.",
    art: "services",
    side: "Only the essentials.",
    note: "Choose the closest description or select “Not sure”. SETU uses what you report and does not diagnose.",
    tone: "peach",
    tag: "Step 2 of 3 · Care needed",
  },
  preferences: {
    title: "Hospital preferences",
    copy: "You can skip these choices and search now.",
    art: "preferences",
    side: "Health coverage is optional.",
    note: "Find nearby hospitals with or without a health card or insurance.",
    tone: "lilac",
    tag: "Step 3 of 3 · Preferences",
  },
  caregiver: {
    title: "Where is care needed?",
    copy: "Enter the patient’s location, even if you’re in another city.",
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
        who: "",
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
        draft.remote === remote
          ? draft
          : {
              ...defaults,
              remote,
              who: "",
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
    if ((context || remote) && !(data.emergencies?.length || data.context)) {
      setError("Choose an option or select ‘Not sure’.");
      return;
    }
    const next = {
      ...data,
      location: data.location.trim(),
      coverage: skip ? "" : data.coverage,
    };
    if ((location || remote) && !next.who) {
      setError("Choose who needs care.");
      return;
    }
    if (!next.location) {
      setError("Enter the patient’s location first.");
      return;
    }
    if (next.location.length < 3) {
      setError("Enter an area, city or PIN code.");
      return;
    }
    if (/^\d+$/.test(next.location) && next.location.length !== 6) {
      setError("Enter a 6-digit PIN code.");
      return;
    }
    if (
      next.hospitalTypes?.length === 1 &&
      next.hospitalTypes[0] === "Government"
    )
      next.budget = "";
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
  const identity = (
    <details className="patient-details">
      <summary>Patient details (optional)</summary>
      <div className="stack">
        <p className="hint">
          Saving this enquiry adds the patient details to your account. Voice
          practice uses made-up details and excludes these identifiers.
        </p>
        {people.length > 0 && (
          <Field label="Use a saved profile">
            <select
              value={selectedPerson?.id || ""}
              onChange={(e) => {
                const p = people.find((person) => person.id === e.target.value);
                if (!p) return;
                setData((prev) => ({
                  ...prev,
                  personId: p.id,
                  who: p.relation === "Myself" ? "Myself" : "Family or friend",
                  coverage: p.coverage,
                  ownership: p.ownership,
                  hospitalTypes:
                    p.ownership === "Government / charitable first"
                      ? ["Government", "Charitable"]
                      : p.ownership === "Private first"
                        ? ["Private"]
                        : [],
                  language: p.language,
                  patientName: undefined,
                  patientAge: undefined,
                }));
              }}
            >
              <option value="">Choose a profile</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {displayPerson(p)} · {p.coverage || "No plan"}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Patient’s name">
          <input
            id="patient-name"
            autoComplete="off"
            maxLength={100}
            value={data.patientName || ""}
            onChange={(e) => setData({ ...data, patientName: e.target.value })}
          />
        </Field>
        <Field label="Age in years">
          <input
            id="patient-age"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={data.patientAge ?? ""}
            onChange={(e) => {
              if (/^\d*$/.test(e.target.value))
                setData({
                  ...data,
                  patientAge:
                    e.target.value === "" ? undefined : Number(e.target.value),
                });
            }}
          />
        </Field>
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
      </div>
    </details>
  );
  const patientLocation = (
    <>
      <ChoiceGroup
        label="Who needs care?"
        options={["Myself", "Family or friend", "Someone else"]}
        required
        value={
          data.who
            ? [data.who === "Family member" ? "Family or friend" : data.who]
            : []
        }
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
      <LocationField
        label={data.who === "Myself" ? "Your location" : "Patient’s location"}
        maps={maps}
        value={data.location}
        change={(value) => update("location", value)}
      />
      {location && maps && (
        <button
          className="text-link locate"
          type="button"
          disabled={busy}
          onClick={locate}
        >
          {busy ? "Locating…" : "Use my current location"}
        </button>
      )}
      {identity}
    </>
  );
  const setEmergencies = (values: string[]) =>
    setData((prev) => ({
      ...prev,
      emergencies: values,
      context: values[0] || "",
      emergencyDetail: values.includes("Other") ? prev.emergencyDetail : "",
    }));
  const careNeeds = (
    <>
      <ChoiceGroup
        label="Type of emergency"
        hideLegend
        options={emergencies.slice(0, 10)}
        value={data.emergencies || (data.context ? [data.context] : [])}
        multiple
        required
        onChange={setEmergencies}
      />
      <details
        className="more-choices"
        open={
          !!data.emergencies?.some((x) => emergencies.slice(10).includes(x)) ||
          undefined
        }
      >
        <summary>
          <span>More emergencies</span>
          <span>Show fewer</span>
        </summary>
        <ChoiceGroup
          label="More emergencies"
          hideLegend
          options={emergencies.slice(10)}
          value={data.emergencies || []}
          multiple
          onChange={(values) =>
            setEmergencies([
              ...(data.emergencies || []).filter(
                (x) => !emergencies.slice(10).includes(x) && x !== "Not sure",
              ),
              ...values.filter((x) => emergencies.slice(10).includes(x)),
            ])
          }
        />
      </details>
      {data.emergencies?.includes("Other") && (
        <div className="stack">
          <Field label="What happened?">
            <textarea
              maxLength={300}
              value={data.emergencyDetail || ""}
              onChange={(e) =>
                setData({ ...data, emergencyDetail: e.target.value })
              }
              placeholder="Type or speak your answer"
            />
          </Field>
          <DictateButton
            label="Dictate what happened"
            onText={(text) =>
              setData({ ...data, emergencyDetail: text.slice(0, 300) })
            }
          />
        </div>
      )}
      <ChoiceGroup
        label="Bed or ward (optional)"
        options={wards}
        value={data.bed ? [data.bed] : []}
        onChange={(values) => update("bed", values[0] || "")}
      />
      <ChoiceGroup
        label="Additional support (optional)"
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
          label="Blood group (optional)"
          options={bloodGroups}
          value={data.bloodGroup ? [data.bloodGroup] : []}
          onChange={(values) =>
            setData({ ...data, bloodGroup: values[0] || "" })
          }
        />
      )}
    </>
  );
  const preferences = (
    <>
      <CoveragePicker
        value={data.coverage}
        category={data.coverageCategory}
        onCategoryChange={(coverageCategory) =>
          setData((prev) => ({ ...prev, coverageCategory }))
        }
        onChange={(text) => update("coverage", text)}
        saved={user ? wallet : []}
      />
      <Link
        className="text-link"
        href="/wallet/upload/?from=search"
        onClick={() => saveDraft(data)}
      >
        Add a health card or insurance
      </Link>
      {warning && <p className="hint">{warning}</p>}
      <ChoiceGroup
        label="Which hospitals do you prefer?"
        options={["All hospitals", ...hospitalTypes]}
        multiple
        value={
          data.hospitalTypes?.length ? data.hospitalTypes : ["All hospitals"]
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
        data.hospitalTypes?.length === 1 &&
        data.hospitalTypes[0] === "Government"
      ) && (
        <ChoiceGroup
          label="Maximum admission deposit (optional)"
          options={[
            "No upfront payment",
            "Up to ₹10,000",
            "Up to ₹25,000",
            "Up to ₹50,000",
            "Up to ₹1,00,000",
            "No limit",
          ]}
          value={
            data.budget
              ? [
                  (
                    {
                      "0": "No upfront payment",
                      "10000": "Up to ₹10,000",
                      "25000": "Up to ₹25,000",
                      "50000": "Up to ₹50,000",
                      "100000": "Up to ₹1,00,000",
                      unlimited: "No limit",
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
                  "No upfront payment": "0",
                  "Up to ₹10,000": "10000",
                  "Up to ₹25,000": "25000",
                  "Up to ₹50,000": "50000",
                  "Up to ₹1,00,000": "100000",
                  "No limit": "unlimited",
                } as Record<string, string>
              )[values[0]] || "",
            )
          }
        />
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
          className="stack care-form"
          data-step={step}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            advance();
          }}
        >
          {remote && <h2 className="sr-only">Patient and location</h2>}
          {(location || remote) && patientLocation}
          {remote && <h2>Care needs</h2>}
          {(context || remote) && careNeeds}
          {remote && <h2>Hospital preferences</h2>}
          {(prefs || remote) && preferences}
          {error && (
            <p role="alert" id="request-error" className="error">
              {error}
            </p>
          )}
          <div className="form-actions care-actions">
            {(prefs || context) && (
              <Link
                className="text-link"
                href={prefs ? "/emergency/context/" : "/emergency/"}
              >
                Back
              </Link>
            )}
            <button className="btn" disabled={busy}>
              {prefs || remote ? "Find hospitals" : "Continue"}
            </button>
          </div>
        </form>
      </Workspace>
    </>
  );
}
