"use client";
import { useEffect, useState } from "react";
import { Field } from "./Ui";
import { coordinates } from "@/lib/discovery/types";

export default function LocationField({
  value,
  change,
  example,
  maps,
  label = "Patient’s location",
}: {
  maps?: boolean;
  label?: string;
  value: string;
  change: (s: string) => void;
  example?: string;
}) {
  const [edited, setEdited] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    if (!edited || value.trim().length < 3 || coordinates(value)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/discovery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "suggest", location: value }),
          signal: controller.signal,
          referrerPolicy: "no-referrer",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted && Array.isArray(data.options)) {
          setSuggestions(data.options);
          setGoogle(data.source === "google");
        }
      } catch {
        /* Suggestions are optional. Typed input remains usable. */
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, edited]);
  return (
    <div className="location-picker">
      <Field label={label}>
        <input
          required
          autoComplete="off"
          value={value}
          maxLength={150}
          list="places"
          placeholder="Enter an area, city or 6-digit PIN code"
          onChange={(e) => {
            const text = e.target.value;
            change(text);
            setEdited(!suggestions.includes(text));
            setSuggestions([]);
            setGoogle(false);
          }}
        />
      </Field>
      <datalist id="places">
        {suggestions.map((item) => (
          <option value={item} key={item} />
        ))}
      </datalist>
      {google && <p className="hint">Suggestions from Google Maps.</p>}
      {!value && example && (
        <button
          type="button"
          className="text-link"
          onClick={() => {
            setEdited(false);
            change(example);
          }}
        >
          Try {example}
        </button>
      )}
    </div>
  );
}
