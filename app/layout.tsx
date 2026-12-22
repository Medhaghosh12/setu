import "@fontsource-variable/outfit";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import "./home.css";
import "./journey.css";
import "./results.css";
import AskSetu from "@/components/AskSetu";
import { LanguageProvider } from "@/components/LanguagePicker";
import { Header, Footer } from "@/components/Site";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SETU · A little closer to care",
  description:
    "Find hospitals near the patient and compare travel times and hospital details.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <AskSetu />
        </LanguageProvider>
      </body>
    </html>
  );
}
