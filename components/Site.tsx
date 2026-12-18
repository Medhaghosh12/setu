"use client";
import Link from "next/link";
import { AuthRedirect, useIdentity } from "./Identity";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Menu,
  X,
  ChevronDown,
  Phone,
  TriangleAlert,
  Globe2,
} from "lucide-react";

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const previous = document.activeElement;
    const el = ref.current!;
    el.showModal();
    return () => {
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="stack">
        <div className="flex items-center justify-between gap-4">
          <h2 id="dialog-title">{title}</h2>
          <button onClick={close} aria-label="Close" className="icon">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Header() {
  const user = useIdentity();
  const path = usePathname().replace(/\/$/, "") || "/";
  const home = path === "/";
  const signIn = path === "/sign-in";
  const toggle = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const [language, setLanguage] = useState(false);
  const urgent = home || path === "/caregiver";
  return (
    <>
      <AuthRedirect />
      <header
        onKeyDown={(e) => {
          if (e.key === "Escape" && menu) {
            setMenu(false);
            toggle.current?.focus();
          }
        }}
      >
        <div className="wrap nav">
          <Link
            className="brand"
            href="/"
            aria-label="SETU home"
            onClick={() => setMenu(false)}
          >
            <span className="ribbons" aria-hidden="true">
              <img src="/art/AubergineRibbon.svg" alt="" />
              <img src="/art/GreenRibbon.svg" alt="" />
            </span>
            setu.
          </Link>
          <nav
            id="navigation"
            aria-label="Main"
            className={menu ? "open" : ""}
            onClick={() => setMenu(false)}
          >
            <Link href="/emergency/">Find care</Link>
            {home && <a href="#story">Our story</a>}
            <Link href="/#how">How it works</Link>
            <Link href="/wallet/">Health wallet</Link>
            {!signIn && (
              <Link
                className="menu-account"
                href={user ? "/enquiries/" : "/sign-in/"}
              >
                {user ? "Account" : "Sign in"}
              </Link>
            )}
            <Link href="/#faq">{home ? "FAQ" : "Help"}</Link>
            {!urgent && !signIn && !path.startsWith("/wallet") && (
              <a href="tel:112" className="urgent-link">
                Call 112
              </a>
            )}
          </nav>
          {signIn && (
            <Link
              href="/emergency/"
              className="account-find-care"
              onClick={() => setMenu(false)}
            >
              Find care <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          {!urgent && !signIn && !path.startsWith("/wallet") && (
            <a className="mobile-urgent" href="tel:112">
              Call 112
            </a>
          )}
          {!signIn && (
            <div className="account">
              <button
                aria-label="EN, language English"
                onClick={() => setLanguage(true)}
              >
                <Globe2 size={17} /> EN <ChevronDown size={15} />
              </button>
              <Link
                className="btn outline-btn"
                href={user ? "/enquiries/" : "/sign-in/"}
                onClick={() => setMenu(false)}
              >
                {user ? "Account" : "Sign in"}
              </Link>
            </div>
          )}
          <button
            aria-expanded={menu}
            aria-controls="navigation"
            aria-label={menu ? "Close menu" : "Open menu"}
            ref={toggle}
            className="icon hamburger"
            onClick={() => {
              setMenu(!menu);
              if (!menu)
                requestAnimationFrame(() =>
                  document.querySelector<HTMLElement>("#navigation a")?.focus(),
                );
            }}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {urgent && (
        <div className="warning">
          <div className="wrap">
            <div className="warning-text">
              <TriangleAlert size={19} aria-hidden="true" />
              <p>
                <strong>Life-threatening emergency?</strong> Call emergency
                services now. Don’t wait for SETU.
              </p>
            </div>
            <a className="btn danger" href="tel:112">
              <Phone aria-hidden="true" size={17} />
              Call 112
            </a>
          </div>
        </div>
      )}
      {language && (
        <Dialog title="Language" close={() => setLanguage(false)}>
          <p>This demo is available in English.</p>
          <button className="btn" onClick={() => setLanguage(false)}>
            English ✓
          </button>
        </Dialog>
      )}
    </>
  );
}

export function Footer() {
  const [info, setInfo] = useState("");
  return (
    <footer>
      <div className="wrap">
        <div>
          <h2>A little closer to care.</h2>
          <p>
            SETU helps navigate healthcare. It is not an emergency dispatch
            service.
          </p>
        </div>
        <div>
          <div className="links">
            <Link href="/emergency/">Find care</Link> ·{" "}
            <Link href="/wallet/">Health wallet</Link> ·{" "}
            <button onClick={() => setInfo("Accessibility")}>
              Accessibility
            </button>{" "}
            · <button onClick={() => setInfo("Privacy")}>Privacy</button>
          </div>
          <small>
            Designed for real people, in real situations. &nbsp;•&nbsp; SETU
            concept
          </small>
        </div>
      </div>
      {info && (
        <Dialog title={info} close={() => setInfo("")}>
          {info === "Privacy" ? (
            <>
              <p>
                Use fictional details and sample files only. This demo keeps
                documents in this browser until you delete them or clear site
                data. Anyone using the same browser profile can access them.
              </p>
              <p>
                Hospital discovery sends the search location, selected directory
                plan and ownership preference to SETU. Address suggestions and
                search may share the location with Google Maps. Saving a
                shortlist adds its listing IDs, directory names and selected
                demo preferences to your account. Optional profiles save a nickname, relationship, plan, language and hospital preference. Favourites and notification choices stay in your account. WhatsApp drafts open only when you choose to share the homepage or try a sample message. They contain no search details. SETU never sends them automatically. Simulations use a scenario
                number and timing. Authorised phone demos send the fictional
                case to Exotel and store structured answers. Only the designated
                demo recipient is called. No hospital is contacted.
              </p>
              <Link className="btn" href="/wallet/" onClick={() => setInfo("")}>
                Manage documents
              </Link>
            </>
          ) : (
            <p>
              Use Tab to move between controls, Enter to follow links and Escape
              to close dialogs. You can type a location without granting GPS
              access. Results include written status labels.
            </p>
          )}
        </Dialog>
      )}
    </footer>
  );
}
