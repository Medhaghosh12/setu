"use client";
import { useState } from "react";
import { Intro, Field } from "@/components/Ui";
export default function Contact() {
  const [message, set] = useState("");
  return (
    <>
      <Intro title="Contact us" copy="Send feedback about SETU." />
      <form
        className="wrap section stack"
        onSubmit={(e) => {
          e.preventDefault();
          set("The contact form is currently unavailable.");
        }}
      >
        <Field label="Name">
          <input required autoComplete="name" />
        </Field>
        <Field label="Email address">
          <input required type="email" autoComplete="email" />
        </Field>
        <Field label="What can we help with?">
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
        <p>Leave out medical records and policy numbers.</p>
        <p className="hint">The contact form is currently unavailable.</p>
        <button className="btn" disabled>
          Send message
        </button>
        {message && <p role="status">{message}</p>}
      </form>
    </>
  );
}
