"use client";
import { useEffect, useState } from "react";
import type { User } from "@netlify/identity";

export function useIdentity() {
  const [user, setUser] = useState<User | null>();
  useEffect(() => {
    let alive = true;
    let stop: (() => void) | undefined;
    void import("@netlify/identity")
      .then(async (auth) => {
        if (!alive) return;
        stop = auth.onAuthChange((_, value) => setUser(value));
        const result = await auth.getUser();
        if (alive) setUser(result);
      })
      .catch(() => {
        if (alive) setUser(null);
      });
    return () => {
      alive = false;
      stop?.();
    };
  }, []);
  return user;
}

export function AuthRedirect() {
  useEffect(() => {
    if (location.pathname.replace(/\/$/, "") === "/sign-in") return;
    if (
      /(?:^#|&)(access_token|invite_token|recovery_token|confirmation_token|email_change_token|error_description)=/.test(
        location.hash,
      )
    ) {
      location.replace("/sign-in/" + location.hash);
    }
  }, []);
  return null;
}

export async function signOut() {
  const { logout } = await import("@netlify/identity");
  await logout();
  try {
    sessionStorage.removeItem("setu.draft.v1");
    sessionStorage.removeItem("setu.search.v1");
  } catch {}
  location.replace("/");
}
