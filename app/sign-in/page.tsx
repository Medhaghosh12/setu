"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, Intro, Workspace } from "@/components/Ui";

export default function SignIn() {
  const [sent, send] = useState(false);
  const [code, setCode] = useState("");
  const [error, warn] = useState("");
  const router = useRouter();
  return (
    <>
      <Intro
        tag="Your SETU account"
        title="Good to see you."
        copy="Try the sign-in demo. No account is created and no SMS is sent."
      />
      <Workspace
        art="signin"
        tone="lilac"
        title="Emergency search is always open."
        copy="You can search as a guest. The sample health wallet also works without signing in."
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            warn("");
            if (!sent) {
              send(true);
              return;
            }
            if (code !== "123456") {
              warn("Use the demo verification code 123456.");
              return;
            }
            router.push("/wallet/");
          }}
        >
          <Field label="Mobile number">
            <input
              type="tel"
              placeholder="+91 XXXXX XXXXX"
              defaultValue="+91 XXXXX XXXXX"
              readOnly
            />
          </Field>
          <button
            className="btn"
            type={sent ? "button" : "submit"}
            onClick={() => {
              if (sent) {
                setCode("");
                warn("");
              }
            }}
          >
            {sent ? "Resend demo code" : "Send OTP"}
          </button>
          {sent && (
            <p role="status" className="hint">
              Demo verification code <strong>123456</strong> · No SMS sent
            </p>
          )}
          <Field label="Verification code">
            <input
              autoComplete="off"
              disabled={!sent}
              placeholder="_  _  _  _  _  _"
              value={code}
              inputMode="numeric"
              maxLength={6}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <button disabled={!sent} className="btn outline-btn">
            Verify code
          </button>
          <Link className="btn outline-btn" href="/emergency/">
            Continue as guest
          </Link>
        </form>
      </Workspace>
    </>
  );
}
