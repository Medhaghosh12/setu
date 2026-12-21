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
        label="Which specialist do you need? (Optional)"
        options={specialists.slice(0, 10)}
        value={other ? ["Other"] : value ? [value] : []}
        onChange={(v) => {
          setOther(v[0] === "Other");
          onChange(v[0] || "");
        }}
      />
      <details>
        <summary>More specialities</summary>
        <ChoiceGroup
          label="Additional specialities"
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
          <DictateButton onText={onChange} />
        </>
      )}
    </section>
  );
}
