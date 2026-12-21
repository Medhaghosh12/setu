"use client";
import { Check } from "lucide-react";
export default function ChoiceGroup({
  label,
  options,
  value,
  onChange,
  multiple = false,
  required = false,
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  required?: boolean;
}) {
  return (
    <fieldset className="choice-group">
      <legend>
        {label}
        {required ? " *" : ""}
      </legend>
      <div>
        {options.map((option) => (
          <label
            key={option}
            className={
              value.includes(option) ? "choice-card selected" : "choice-card"
            }
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={label}
              checked={value.includes(option)}
              onChange={() =>
                onChange(
                  multiple
                    ? value.includes(option)
                      ? value.filter((x) => x !== option)
                      : [...value, option]
                    : [option],
                )
              }
            />
            <span>{option}</span>
            {value.includes(option) && <Check size={18} aria-hidden="true" />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
