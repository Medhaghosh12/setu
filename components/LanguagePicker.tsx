"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Globe2, Check, ChevronDown } from "lucide-react";
import { Dialog } from "./Site";
import {
  languages,
  isLanguage,
  languageName,
  languageDirection,
  languageAliases,
  voiceLanguages,
  type LanguageCode,
} from "@/lib/languages";
import {
  browserTranslator,
  pageTranslator,
  type BrowserTranslator,
} from "@/lib/website-translation";
type LanguageContextValue = {
  language: LanguageCode;
  availability: Record<string, string>;
  busy: boolean;
  notice: string;
  choose: (code: LanguageCode) => Promise<void>;
};
const Context = createContext<LanguageContextValue>({
  language: "en",
  availability: { en: "available" },
  busy: false,
  notice: "",
  choose: async () => {},
});
export const useWebsiteLanguage = () => useContext(Context);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<LanguageCode>("en"),
    [availability, setAvailability] = useState<Record<string, string>>({
      en: "available",
    }),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const engine = useRef<ReturnType<typeof pageTranslator> | null>(null),
    translator = useRef<BrowserTranslator | null>(null),
    selected = useRef<LanguageCode>("en"),
    running = useRef(false);
  async function choose(code: LanguageCode) {
    if (running.current) return;
    if (code === "en") {
      engine.current?.restore();
      translator.current?.destroy?.();
      translator.current = null;
      selected.current = "en";
      setLanguage("en");
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      try {
        localStorage.setItem("setu.website.language", "en");
      } catch {}
      setNotice("");
      return;
    }
    const factory = browserTranslator();
    if (!factory || availability[code] === "unavailable") {
      setNotice(
        "Website translation isn’t available for this language in this browser.",
      );
      return;
    }
    running.current = true;
    setBusy(true);
    setNotice("Preparing language… A language download may be needed.");
    try {
      const next = await factory.create({
        sourceLanguage: "en",
        targetLanguage: code,
        monitor: (m) =>
          m.addEventListener("downloadprogress", (e) =>
            setNotice(
              "Preparing language… " + Math.round(e.loaded * 100) + "%",
            ),
          ),
      });
      engine.current ??= pageTranslator();
      engine.current.restore();
      translator.current?.destroy?.();
      translator.current = next;
      selected.current = code;
      await engine.current.apply(next, code);
      setLanguage(code);
      document.documentElement.lang = code;
      document.documentElement.dir = languageDirection(code);
      try {
        localStorage.setItem("setu.website.language", code);
      } catch {}
      setNotice(
        "Translations are automated. Confirm important care information with the hospital.",
      );
    } catch {
      engine.current?.restore();
      selected.current = "en";
      setLanguage("en");
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      setNotice("We couldn’t load this language. English is still selected.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    let alive = true;
    const factory = browserTranslator();
    if (!factory) return;
    void Promise.all(
      languages
        .filter((l) => l[0] !== "en")
        .map(
          async ([code]) =>
            [
              code,
              await factory
                .availability({ sourceLanguage: "en", targetLanguage: code })
                .catch(() => "unavailable"),
            ] as const,
        ),
    ).then((entries) => {
      if (alive) {
        setAvailability({ en: "available", ...Object.fromEntries(entries) });
        try {
          const saved = localStorage.getItem("setu.website.language");
          if (isLanguage(saved) && saved !== "en") {
            if (
              entries.some(
                ([code, state]) => code === saved && state === "available",
              )
            )
              void choose(saved);
            else
              setNotice(
                "Your preferred language needs a download or isn’t available in this browser. Open Language to choose it again.",
              );
          }
        } catch {}
      }
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const observer = new MutationObserver(() => {
      if (selected.current === "en" || running.current || !translator.current)
        return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!translator.current || selected.current === "en") return;
        running.current = true;
        void engine.current
          ?.apply(translator.current, selected.current)
          .catch(() =>
            setNotice(
              "Some text couldn’t be translated. Return to English or try again.",
            ),
          )
          .finally(() => {
            running.current = false;
          });
      }, 120);
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-label", "placeholder", "title", "alt"],
    });
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      translator.current?.destroy?.();
    };
  }, []);
  return (
    <Context.Provider value={{ language, availability, busy, notice, choose }}>
      {children}
    </Context.Provider>
  );
}
export default function LanguagePicker({
  label,
  channel = "website",
  value,
  onChange,
}: {
  label?: string;
  channel?: "website" | "voice" | "updates";
  value?: LanguageCode;
  onChange?: (code: LanguageCode) => void;
}) {
  const context = useWebsiteLanguage();
  const [open, show] = useState(false),
    [query, search] = useState(""),
    [more, setMore] = useState(false);
  const selected = value || context.language;
  const entries = languages.filter(
    (l, i) =>
      (query || more || i < 7 || l[0] === selected) &&
      [...l, languageAliases[l[0]] || ""]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  return (
    <>
      <button
        type="button"
        className="language-trigger"
        aria-label={
          "Change language. Current language is " + languageName(selected) + "."
        }
        onClick={() => show(true)}
      >
        <Globe2 size={18} aria-hidden="true" />
        <span>{label || selected.toUpperCase()}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <Dialog title="Choose your language" close={() => show(false)}>
          <div className="language-content stack" translate="no">
            <label className="field">
              <span>Search languages</span>
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Search languages"
              />
            </label>
            {channel === "website" && (
              <p className="hint">
                Available website translations depend on this browser.
                Unavailable languages cannot be selected. A language download
                may be needed.
              </p>
            )}
            <div
              className="language-options"
              role="group"
              aria-label="Languages"
            >
              {entries.map(([code, name, native]) => {
                const supported =
                  channel === "website"
                    ? context.availability[code] &&
                      context.availability[code] !== "unavailable"
                    : channel === "voice"
                      ? voiceLanguages.has(code)
                      : true;
                return (
                  <button
                    key={code}
                    type="button"
                    disabled={!supported || context.busy}
                    aria-pressed={selected === code}
                    onClick={() => {
                      if (channel === "website") void context.choose(code);
                      else onChange?.(code);
                      if (channel !== "website") show(false);
                    }}
                  >
                    <span lang={code}>{native}</span>
                    <span>
                      {name}
                      {!supported && (
                        <small>Not available for this channel</small>
                      )}
                    </span>
                    {selected === code && (
                      <Check size={18} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
            {!entries.length && (
              <p>No languages found. Try another spelling.</p>
            )}
            {!query && !more && (
              <button
                type="button"
                className="text-link"
                onClick={() => setMore(true)}
              >
                More languages
              </button>
            )}
            {context.notice && channel === "website" && (
              <p className="hint" role="status">
                {context.notice}
              </p>
            )}
            <button
              className="btn outline-btn"
              type="button"
              onClick={() => show(false)}
            >
              Done
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
