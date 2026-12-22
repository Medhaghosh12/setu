"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import DictateButton from "./DictateButton";
import {
  coverageGroups,
  coverageLabels,
  customCoverage,
  kindForCoverage,
  type CoverageKind,
} from "@/lib/coverage";
export default function CoveragePicker({
  value,
  onChange,
  saved,
  category,
  onCategoryChange,
}: {
  value: string;
  onChange: (v: string) => void;
  saved: string[];
  category?: CoverageKind;
  onCategoryChange?: (v: CoverageKind | undefined) => void;
}) {
  const id = useId(),
    root = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const seen = new Set<string>();
  const groups: readonly (readonly [string, readonly string[]])[] = [
    ...(saved.length ? [["Saved cards", saved] as const] : []),
    ...coverageGroups,
  ].map(
    ([name, items]) =>
      [
        name,
        items.filter((item) => {
          if (seen.has(item)) return false;
          seen.add(item);
          return true;
        }),
      ] as const,
  );
  const known = groups.some(([, items]) => items.includes(value));
  const otherLabel = Object.keys(customCoverage).find(
    (k) => customCoverage[k] === category,
  );
  const isCustom =
    !!category &&
    !["none", "unknown"].includes(category) &&
    (!known || !!customCoverage[value]);
  const display = isCustom
    ? otherLabel || value
    : coverageLabels[value] || value;
  const [query, setQuery] = useState(display),
    [open, show] = useState(false),
    [active, setActive] = useState(-1);
  useEffect(() => {
    if (!open) setQuery(display);
  }, [display, open]);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) show(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const filtered = groups.map(
    ([name, items]) =>
      [
        name,
        [...new Set(items)].filter(
          (item) =>
            (coverageLabels[item] || item)
              .toLocaleLowerCase()
              .includes(query.trim().toLocaleLowerCase()) ||
            item.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
        ),
      ] as const,
  );
  const options = filtered.flatMap(([, items]) => items);
  function choose(option: string) {
    input.current?.focus();
    onCategoryChange?.(kindForCoverage(option));
    onChange(customCoverage[option] ? "" : option);
    show(false);
    setActive(-1);
  }
  return (
    <div ref={root} className="coverage-picker stack">
      <div className="coverage-field">
        <label className="field" htmlFor={id}>
          <span>Health card or insurance (optional)</span>
          <input
            id={id}
            ref={input}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={id + "-list"}
            aria-activedescendant={
              open && active >= 0 ? id + "-option-" + active : undefined
            }
            value={query}
            placeholder="Search by plan or provider"
            autoComplete="off"
            onFocus={() => {
              show(true);
              setQuery("");
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              show(true);
              setActive(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                show(false);
                setQuery(display);
              } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                show(true);
                setActive((i) =>
                  options.length
                    ? (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) %
                      options.length
                    : -1,
                );
              } else if (e.key === "Enter" && open) {
                e.preventDefault();
                if (options[active]) choose(options[active]);
                else if (query.trim()) {
                  onCategoryChange?.("other");
                  onChange(query.trim());
                  show(false);
                }
              }
            }}
          />
        </label>
        <div className="coverage-tools">
          {(value || category) && (
            <button
              type="button"
              className="icon"
              aria-label="Clear health card or insurance"
              onClick={() => {
                onChange("");
                onCategoryChange?.(undefined);
                setQuery("");
                show(false);
              }}
            >
              <X size={18} />
            </button>
          )}
          <button
            type="button"
            className="icon"
            aria-label="Show health card or insurance plans"
            aria-expanded={open}
            onClick={() => {
              show(!open);
              setQuery("");
              input.current?.focus();
            }}
          >
            <ChevronDown size={20} />
          </button>
        </div>
      </div>
      <DictateButton
        label="Say the plan name"
        onText={(text) => {
          input.current?.focus();
          setQuery(text);
          show(true);
          setActive(-1);
        }}
      />
      {open && (
        <div
          id={id + "-list"}
          className="coverage-options"
          role="listbox"
          aria-label="Health card or insurance plans"
        >
          {filtered.map(
            ([group, items]) =>
              items.length > 0 && (
                <div key={group} role="group" aria-label={group}>
                  <p className="option-heading">{group}</p>
                  {items.map((option) => {
                    const index = options.indexOf(option);
                    return (
                      <button
                        key={option}
                        id={id + "-option-" + index}
                        type="button"
                        role="option"
                        aria-selected={value === option || active === index}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => choose(option)}
                      >
                        {coverageLabels[option] || option}
                      </button>
                    );
                  })}
                </div>
              ),
          )}
          {!options.length && (
            <p className="hint">
              No matching plan. Add the name or continue without it.
            </p>
          )}
          {query.trim() && !options.includes(query.trim()) && (
            <button
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => {
                onCategoryChange?.("other");
                onChange(query.trim());
                show(false);
              }}
            >
              Use “{query.trim()}”
            </button>
          )}
        </div>
      )}
      {isCustom && (
        <div className="stack">
          <label className="field">
            <span>Scheme or insurer</span>
            <input
              value={customCoverage[value] ? "" : value}
              maxLength={80}
              placeholder="Enter or say the plan name"
              onChange={(e) => onChange(e.target.value)}
            />
          </label>
          <DictateButton label="Say the scheme or insurer" onText={onChange} />
        </div>
      )}
    </div>
  );
}
