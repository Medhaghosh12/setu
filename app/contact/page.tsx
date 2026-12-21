"use client";
import { useState } from "react";
import { Intro, Field } from "@/components/Ui";
export default function Contact() {
  const [message, set] = useState("");
  return (
    <>
      <Intro title="Contact Us" copy="Send feedback about SETU." />
      <form
        className="wrap section stack"
        onSubmit={(e) => {
          e.preventDefault();
          set(
            "Contact submission is not connected yet. Your message has not been sent.",
          );
        }}
      >
        <Field label="Name">
          <input required autoComplete="name" />
        </Field>
        <Field label="Email address">
          <input required type="email" autoComplete="email" />
        </Field>
        <Field label="Nature of enquiry">
          <select required>
            {[
              "Report incorrect hospital information",
              "Technical support",
              "Privacy concerns",
              "Accessibility feedback",
              "General feedback",
              "Hospital partnership",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Message">
          <textarea required maxLength={4000} />
        </Field>
        <p>
          The operator’s contact destination is awaiting configuration. Do not
          include medical records or policy numbers.
        </p>
        <button className="btn">Submit</button>
        {message && <p role="status">{message}</p>}
      </form>
    </>
  );
}
