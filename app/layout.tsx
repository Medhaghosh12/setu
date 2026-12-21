import "@fontsource-variable/outfit";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import "./home.css";
import "./journey.css";
import "./results.css";
import AskSetu from "@/components/AskSetu";
import { Header, Footer } from "@/components/Site";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SETU · A little closer to care",
  description:
    "Explore a simulated hospital search and compare demo responses. For emergencies call 112.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <AskSetu />
      </body>
    </html>
  );
}
