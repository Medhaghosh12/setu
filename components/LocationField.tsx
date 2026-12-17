"use client";
import { useEffect, useState } from "react";
import { Field } from "./Ui";
import { coordinates } from "@/lib/discovery/types";

export default function LocationField({
  value,
  change,
  example,
  maps,
}: {
  maps?: boolean;
  value: string;
  change: (s: string) => void;
  example: string;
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
      <Field label="Patient location">
        <input
          required
          autoComplete="off"
          value={value}
          maxLength={150}
          list="places"
          aria-describedby="location-guidance"
          placeholder="Area and city, or six-digit PIN"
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
      <p id="location-guidance" className="hint">
        {maps === false
          ? "Search saved directories by PIN or city. GPS and travel estimates are unavailable."
          : "Use an area or PIN only. Suggestions and search may use Google Maps."}{" "}
        {google && <strong>Suggestions from Google Maps.</strong>}
      </p>
      {!value && (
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
