"use client";
import { useId } from "react";
export default function ChoiceGroup({
  label,
  options,
  value,
  onChange,
  multiple = false,
  required = false,
  hints = {},
  hideLegend = false,
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  required?: boolean;
  hints?: Record<string, string>;
  hideLegend?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="choice-group">
      <legend className={hideLegend ? "sr-only" : undefined}>{label}</legend>
      <div>
        {options.map((option, index) => (
          <label
            key={option}
            className={
              value.includes(option) ? "choice-card selected" : "choice-card"
            }
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={label}
              aria-describedby={
                hints[option] ? id + "-hint-" + index : undefined
              }
              checked={value.includes(option)}
              onClick={(event) => {
                if (!multiple && !required && value.includes(option)) {
                  onChange([]);
                }
              }}
              onChange={() =>
                onChange(
                  multiple
                    ? value.includes(option)
                      ? value.filter((x) => x !== option)
                      : option === "Not sure"
                        ? [option]
                        : [...value.filter((v) => v !== "Not sure"), option]
                    : value.includes(option) && !required
                      ? []
                      : [option],
                )
              }
            />
            <span>
              {option}
              {hints[option] && (
                <small id={id + "-hint-" + index} aria-hidden="true">
                  {hints[option]}
                </small>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
