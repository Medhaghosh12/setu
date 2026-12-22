"use client";
import Link from "next/link";
import Accessibility from "./Accessibility";
import LanguagePicker from "./LanguagePicker";
import { AskTrigger } from "./AskSetu";
import { AuthRedirect, useIdentity } from "./Identity";
import { usePathname } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";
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
  closeLabel = "Close",
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  closeLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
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
      aria-labelledby={titleId}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="stack">
        <div className="flex items-center justify-between gap-4">
          <h2 id={titleId}>{title}</h2>
          <button onClick={close} aria-label={closeLabel} className="icon">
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
  const urgent = false;
  const showEmergency =
    path.startsWith("/emergency") ||
    path.startsWith("/search") ||
    path === "/caregiver";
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
            onClick={(event) => {
              if ((event.target as Element).closest("a")) setMenu(false);
            }}
          >
            <Link
              href="/emergency/"
              aria-current={path.startsWith("/emergency") ? "page" : undefined}
            >
              Find care
            </Link>
            <Link href="/#story">Our story</Link>
            <Link
              href="/wallet/"
              aria-current={path.startsWith("/wallet") ? "page" : undefined}
            >
              Health Wallet
            </Link>
            <AskTrigger />
            <div className="menu-language">
              <LanguagePicker />
            </div>
            {!signIn && (
              <Link
                className="menu-account"
                href={user ? "/enquiries/" : "/sign-in/"}
              >
                {user ? "Account" : "Sign in"}
              </Link>
            )}
          </nav>
          {showEmergency && (
            <a className="care-emergency" href="tel:112">
              Call 112
            </a>
          )}
          {true && (
            <div className="account">
              <LanguagePicker />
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
    </>
  );
}

export function Footer() {
  return (
    <footer className="compact-footer">
      <div className="wrap">
        <p>© {new Date().getFullYear()} SETU. All rights reserved.</p>
        <nav aria-label="Footer">
          <Link href="/privacy/">Privacy policy</Link>
          <Link href="/terms/">Terms of use</Link>
          <Accessibility />
          <Link href="/contact/">Contact us</Link>
        </nav>
      </div>
    </footer>
  );
}
