"use client";
import { useEffect, useState } from "react";
import { Dialog } from "./Site";
import LanguagePicker, { useWebsiteLanguage } from "./LanguagePicker";
const initial = {
  size: 100,
  contrast: false,
  motion: false,
  spacing: false,
  links: false,
};
export default function Accessibility() {
  const website = useWebsiteLanguage();
  const [open, show] = useState(false),
    [settings, set] = useState(initial);
  useEffect(() => {
    try {
      set({
        ...initial,
        ...JSON.parse(localStorage.getItem("setu.accessibility") || "{}"),
      });
    } catch {}
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = settings.size + "%";
    root.classList.toggle("access-large", settings.size > 100);
    for (const key of ["contrast", "motion", "spacing", "links"] as const)
      root.classList.toggle("access-" + key, settings[key]);
    window.dispatchEvent(new Event("setu:accessibility"));
    try {
      localStorage.setItem("setu.accessibility", JSON.stringify(settings));
    } catch {}
  }, [settings]);
  return (
    <>
      <button onClick={() => show(true)}>Accessibility</button>
      {open && (
        <Dialog title="Accessibility settings" close={() => show(false)}>
          <label className="field">
            Text size
            <select
              value={settings.size}
              onChange={(e) =>
                set({ ...settings, size: Number(e.target.value) })
              }
            >
              <option value={100}>Standard</option>
              <option value={112}>Large</option>
              <option value={125}>Larger</option>
            </select>
          </label>
          {(
            [
              ["contrast", "High contrast"],
              ["motion", "Reduce motion"],
              ["spacing", "Increase text spacing"],
              ["links", "Highlight links"],
            ] as const
          ).map(([key, label]) => (
            <label className="choice" key={key}>
              <input
                type="checkbox"
                checked={settings[key]}
                onChange={(e) => set({ ...settings, [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
          <LanguagePicker label="Website language" />
          <button
            className="btn outline-btn"
            onClick={() => {
              set(initial);
              void website.choose("en");
            }}
          >
            Reset settings
          </button>
        </Dialog>
      )}
    </>
  );
}
