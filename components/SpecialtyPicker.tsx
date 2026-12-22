"use client";
import { useState } from "react";
import { specialists } from "@/lib/request-options";
import ChoiceGroup from "./ChoiceGroup";
import DictateButton from "./DictateButton";
export default function SpecialtyPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [other, setOther] = useState(
    value === "Other" || (!!value && !specialists.includes(value)),
  );
  return (
    <section className="stack">
      <ChoiceGroup
        label="Which speciality do you need? (optional)"
        hints={{
          "Emergency & Trauma": "Accidents and serious injuries",
          Cardiology: "Heart",
          Neurology: "Brain and nerves",
          Orthopaedics: "Bones and fractures",
          "General Medicine": "General medical care",
          Paediatrics: "Children’s health",
          "Obstetrics & Gynaecology": "Pregnancy and women’s health",
          Pulmonology: "Lungs and breathing",
        }}
        options={specialists.slice(0, 10)}
        value={other ? ["Other"] : value ? [value] : []}
        onChange={(v) => {
          setOther(v[0] === "Other");
          onChange(v[0] || "");
        }}
      />
      <details
        className="more-choices"
        open={specialists.slice(10).includes(value) || undefined}
      >
        <summary>
          <span>More specialities</span>
          <span>Show fewer</span>
        </summary>
        <ChoiceGroup
          label="More specialities"
          hideLegend
          hints={{
            "General Surgery": "Surgical care",
            Neurosurgery: "Brain and spine surgery",
            Gastroenterology: "Stomach and digestion",
            Nephrology: "Kidneys",
            Urology: "Urinary system",
            Oncology: "Cancer care",
            ENT: "Ear, nose and throat",
            Ophthalmology: "Eye care",
            "Burns & Plastic Surgery": "Burns and reconstructive care",
          }}
          options={specialists.slice(10)}
          value={[value]}
          onChange={(v) => {
            setOther(false);
            onChange(v[0] || "");
          }}
        />
      </details>
      {other && (
        <>
          <label className="field">
            <span>Specify the speciality</span>
            <input
              value={value === "Other" ? "" : value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Type or say the specialist you need"
              maxLength={80}
            />
          </label>
          <DictateButton label="Say the speciality" onText={onChange} />
        </>
      )}
    </section>
  );
}
