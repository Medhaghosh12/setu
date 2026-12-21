"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
} from "lucide-react";
import Art from "@/components/Art";
import type { FormEvent } from "react";
import "./account.css";
import {
  acceptInvite,
  getSettings,
  getUser,
  handleAuthCallback,
  login,
  oauthLogin,
  requestPasswordRecovery,
  signup,
  updateUser,
  type Settings,
} from "@netlify/identity";

function rememberSearch() {
  if (
    new URLSearchParams(location.search).get("next") === "/search/discover/"
  ) {
    try {
      sessionStorage.setItem("setu.signin.return", "/search/discover/");
    } catch {}
  }
}
function finishSignIn() {
  let search =
    new URLSearchParams(location.search).get("next") === "/search/discover/";
  try {
    search ||=
      sessionStorage.getItem("setu.signin.return") === "/search/discover/";
    sessionStorage.removeItem("setu.signin.return");
  } catch {}
  location.replace(search ? "/search/discover/" : "/enquiries/");
}

export default function SignIn() {
  const [settings, setSettings] = useState<Settings | null>();
  const [mode, change] = useState<
    "login" | "signup" | "invite" | "recovery" | "forgot" | "confirm"
  >("login");
  const [error, warn] = useState("");
  const [notice, notify] = useState("");
  const [busy, pending] = useState(false);
  const [revealed, showPassword] = useState(false);
  const invite = useRef("");
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    rememberSearch();
    started.current = true;
    async function start() {
      try {
        const callback = await handleAuthCallback();
        if (callback?.type === "invite") {
          invite.current = callback.token ?? "";
          change("invite");
        } else if (callback?.type === "recovery") {
          change("recovery");
        } else if (callback?.user || (await getUser())) {
          finishSignIn();
          return;
        } else if (location.hash.includes("error_description")) throw Error();
      } catch {
        window.history.replaceState(null, "", "/sign-in/");
        warn(
          "This sign-in link didn’t work. Request a new link or sign in again.",
        );
      }
      try {
        setSettings(await getSettings());
      } catch {
        setSettings(null);
      }
    }
    void start();
  }, []);
  const creating = mode === "invite" || mode === "recovery";
  const registering = mode === "signup";
  const choosingPassword = registering || creating;
  const forgot = mode === "forgot";
  const email = settings?.providers.email;
  const google = settings?.providers.google;
  const open = email && settings?.disableSignup === false;
  function switchMode(next: "login" | "signup" | "forgot") {
    showPassword(false);
    change(next);
    warn("");
    notify("");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (registering && !open)) return;
    showPassword(false);
    const data = new FormData(e.currentTarget);
    const address = String(data.get("email") || "").trim(),
      password = String(data.get("password") || "");
    pending(true);
    warn("");
    notify("");
    try {
      if (forgot) {
        await requestPasswordRecovery(address);
        notify(
          "If this address has an account, check your email for a reset link.",
        );
        return;
      }
      if (registering) {
        const account = await signup(address, password);
        if (!account.confirmedAt && !settings?.autoconfirm) {
          change("confirm");
          return;
        }
        if (!(await getUser())) await login(address, password);
      } else if (mode === "invite")
        await acceptInvite(invite.current, password);
      else if (mode === "recovery") await updateUser({ password });
      else await login(address, password);
      finishSignIn();
    } catch {
      warn(
        registering
          ? "Couldn’t create the account. Check your details or try signing in if you already have an account."
          : creating
            ? "Couldn’t set the password. Check the link or request another."
            : forgot
              ? "Couldn’t request the email. Try again later."
              : "Sign-in failed. Check your email and password.",
      );
    } finally {
      pending(false);
    }
  }
  function continueWithGoogle() {
    try {
      oauthLogin("google");
    } catch (e) {
      if (!(e instanceof Error && e.message.includes("Redirecting")))
        warn("Google sign-in is unavailable.");
    }
  }
  const entry = mode === "login" || registering;
  const title = {
    login: (
      <>
        Good to see <span>you.</span>
      </>
    ),
    signup: (
      <>
        Join <span>SETU.</span>
      </>
    ),
    recovery: "Choose a password.",
    invite: "Choose a password.",
    forgot: "Reset your password.",
    confirm: "Check your inbox.",
  }[mode];
  const copy = {
    login: "Sign in to see your saved shortlists and enquiries.",
    signup: "Save your hospital shortlists and revisit your enquiries.",
    recovery: "Set a new password for your SETU account.",
    invite: "Set a password to accept your invitation to SETU.",
    forgot: "Enter your account email to request a reset link.",
    confirm: "Open the confirmation link in your email to finish signing up.",
  }[mode];

  return (
    <div className="account-page wrap">
      <section className="account-form" aria-labelledby="account-title">
        <div className="account-intro">
          <div className="eyebrow">
            <Activity size={21} aria-hidden="true" /> Your SETU account
          </div>
          <h1 id="account-title">{title}</h1>
          <p>{copy}</p>
        </div>
        {mode === "confirm" ? (
          <div className="stack" role="status">
            <p>
              If the email hasn’t arrived, check your spam folder or make sure
              you used the right address.
            </p>
            <button
              type="button"
              className="text-link"
              onClick={() => switchMode("login")}
            >
              Back to sign-in
            </button>
          </div>
        ) : settings === undefined && !creating ? (
          <p role="status">Checking sign-in options…</p>
        ) : !email && !google && !creating ? (
          <div className="stack">
            <p role="status">
              Account sign-in is currently unavailable. You can still search for
              hospitals and compare listings.
            </p>
            <button className="text-link" onClick={() => location.reload()}>
              Check sign-in again
            </button>
          </div>
        ) : (
          <>
            {entry && google && (
              <>
                <button
                  type="button"
                  className="account-google"
                  disabled={busy}
                  onClick={continueWithGoogle}
                >
                  <img width="20" height="20" src="/google-g.png" alt="" />
                  Continue with Google
                </button>
                {email && <div className="account-divider">or</div>}
              </>
            )}
            {(email || creating) && (
              <form key={mode} onSubmit={submit} aria-busy={busy}>
                {!creating && (
                  <div className="account-field">
                    <label htmlFor="account-email">Email address</label>
                    <div className="account-input">
                      <Mail size={19} aria-hidden="true" />
                      <input
                        id="account-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>
                )}
                {!forgot && (
                  <div className="account-field">
                    <div className="account-label">
                      <label htmlFor="account-password">
                        {choosingPassword ? "New password" : "Password"}
                      </label>
                      {mode === "login" && (
                        <button
                          type="button"
                          className="account-action"
                          disabled={busy}
                          onClick={() => switchMode("forgot")}
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="account-input">
                      <LockKeyhole size={19} aria-hidden="true" />
                      <input
                        id="account-password"
                        type={revealed ? "text" : "password"}
                        name="password"
                        autoComplete={
                          choosingPassword ? "new-password" : "current-password"
                        }
                        required
                        minLength={choosingPassword ? 12 : 1}
                        placeholder={
                          choosingPassword
                            ? "Create a password"
                            : "Enter your password"
                        }
                        aria-describedby={
                          choosingPassword ? "password-help" : undefined
                        }
                      />
                      <button
                        className="icon"
                        type="button"
                        aria-label={
                          revealed ? "Hide password" : "Show password"
                        }
                        onClick={() => showPassword(!revealed)}
                      >
                        {revealed ? (
                          <EyeOff size={20} aria-hidden="true" />
                        ) : (
                          <Eye size={20} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {choosingPassword && (
                      <small id="password-help">
                        Use at least 12 characters.
                      </small>
                    )}
                  </div>
                )}
                <button
                  type="submit"
                  className="btn account-submit"
                  disabled={busy}
                >
                  {busy
                    ? "Please wait…"
                    : registering
                      ? "Create account with email"
                      : creating
                        ? "Save password"
                        : forgot
                          ? "Send reset link"
                          : "Sign in with email"}
                  {!busy && <ArrowRight size={19} aria-hidden="true" />}
                </button>
              </form>
            )}
          </>
        )}
        {notice && (
          <p role="status" className="account-notice">
            {notice}
          </p>
        )}
        {error && (
          <p className="error account-notice" role="alert">
            {error}
          </p>
        )}
        {entry && open && (
          <p className="account-switch">
            {registering ? "Already have an account?" : "New to SETU?"}{" "}
            <button
              className="account-action"
              disabled={busy}
              onClick={() => switchMode(registering ? "login" : "signup")}
            >
              {registering ? "Sign in" : "Create account"}
            </button>
          </p>
        )}
        {mode === "login" && settings?.disableSignup && (
          <p className="account-switch">
            New accounts currently require an invitation.
          </p>
        )}
        {forgot && (
          <div className="account-switch">
            <button
              type="button"
              className="account-action"
              disabled={busy}
              onClick={() => switchMode("login")}
            >
              Back to sign-in
            </button>
          </div>
        )}
      </section>
      <aside className="account-guest lilac">
        <div className="illustration signin">
          <Art name="signin" priority sizes="(max-width: 760px) 88vw, 46vw" />
        </div>
        <div className="guest-intro">
          <h2>Emergency search is always open.</h2>
          <p>
            Find nearby hospitals and compare your options without signing in.
          </p>
          <Link className="text-link" href="/emergency/">
            Continue as guest <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </aside>
    </div>
  );
}
