import Art from "./Art";
import type { ReactNode } from "react";
export function Intro({
  tag,
  title,
  copy,
}: {
  tag?: string;
  title: string;
  copy: string;
}) {
  return (
    <div className="lavender">
      <section className="wrap intro">
        {tag && (
          <div
            className="eyebrow"
            aria-current={tag.startsWith("Step ") ? "step" : undefined}
          >
            {tag}
          </div>
        )}
        <h1>{title}</h1>
        {copy && <p>{copy}</p>}
      </section>
    </div>
  );
}

export function Workspace({
  art,
  title,
  copy,
  tone = "mint",
  children,
}: {
  art: string;
  title: string;
  copy: string;
  tone?: string;
  children: ReactNode;
}) {
  return (
    <div className="wrap workspace">
      <div className="stack">{children}</div>
      <aside className={"art-panel " + tone}>
        <div className={"illustration " + art}>
          <Art name={art} />
        </div>
        <h2>{title}</h2>
        <p>{copy}</p>
      </aside>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Status({
  tone = "unknown",
  children,
}: {
  tone?: "yes" | "pending" | "unknown" | "no";
  children: ReactNode;
}) {
  return (
    <div className={"status " + tone}>
      <span aria-hidden="true">
        {{ yes: "✓", unknown: "?", pending: "◷", no: "×" }[tone]}
      </span>{" "}
      {children}
    </div>
  );
}
