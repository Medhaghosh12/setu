"use client";
import Link from "next/link";
import Accessibility from "./Accessibility";
import { AskTrigger } from "./AskSetu";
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
  const urgent = false;
  const showEmergency =
    path.startsWith("/emergency") || path.startsWith("/search");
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
            <Link href="/#story">Our Story</Link>
            <Link href="/wallet/">Health wallet</Link>
            {!signIn && (
              <Link
                className="menu-account"
                href={user ? "/enquiries/" : "/sign-in/"}
              >
                {user ? "Account" : "Sign in"}
              </Link>
            )}
            <AskTrigger />
            {showEmergency && (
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
          {showEmergency && (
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
          <p>The website is currently available in English.</p>
          <button className="btn" onClick={() => setLanguage(false)}>
            English ✓
          </button>
        </Dialog>
      )}
    </>
  );
}

export function Footer() {
  return (
    <footer className="compact-footer">
      <div className="wrap">
        <p>© {new Date().getFullYear()} SETU. All rights reserved.</p>
        <nav aria-label="Footer">
          <Link href="/privacy/">Privacy Policy</Link>
          <Link href="/terms/">Terms of Use</Link>
          <Accessibility />
          <Link href="/contact/">Contact Us</Link>
        </nav>
      </div>
    </footer>
  );
}
