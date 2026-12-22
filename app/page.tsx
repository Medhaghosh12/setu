import { AskTrigger } from "@/components/AskSetu";
import Network from "@/components/Network";
import HomeMotion from "@/components/HomeMotion";
import Timeline from "@/components/Timeline";
import Art from "@/components/Art";
import {
  Activity,
  MapPin,
  AudioLines,
  ListChecks,
  ArrowRight,
  BadgeIndianRupee,
  HeartHandshake,
  Hospital,
  Check,
} from "lucide-react";
import Link from "next/link";
import { Status } from "@/components/Ui";
import WhatsApp from "@/components/WhatsApp";

const story = [
  [
    "A call from home",
    "A mother has a stroke while her son is studying in another state.",
  ],
  [
    "Finding stroke care",
    "He needs a hospital near her with a bed and a doctor who can treat her.",
  ],
  [
    "Calling one hospital at a time",
    "He keeps asking the same questions. Is there a bed? Do you accept her health card?",
  ],
  [
    "How SETU helps",
    "He can compare hospitals near his mother, even from another state.",
  ],
];
const barriers = [
  [
    "Can they treat the patient?",
    "Does the hospital have the right doctor and a bed available?",
    "lilac",
  ],
  [
    "What will it cost?",
    "Will the hospital accept the patient’s health card? How much is due on admission?",
    "peach",
  ],
  [
    "How can I help from here?",
    "Which hospitals are closest to the patient, and how can I reach them?",
    "mint",
  ],
];
const reasons = [
  ["One search", "Compare nearby branches and estimated travel times."],
  [
    "Health cards and insurance",
    "Keep the patient’s plan details handy when you call.",
  ],
  ["Care from another city", "Search near the patient, wherever you are."],
  [
    "Travel time",
    "See estimated driving times to the correct hospital branch.",
  ],
];
const questions = [
  [
    "How is SETU different from 108 or 112?",
    "SETU helps you find hospitals. It can’t send an ambulance. For emergency help, call 112 or 108 where available.",
  ],
  [
    "Why use SETU instead of a map?",
    "SETU brings travel times, hospital types and your care preferences into one search.",
  ],
  [
    "Does SETU reserve a bed?",
    "No. A hospital may have a bed when it replies, but availability can change. Confirm admission with the hospital.",
  ],
  [
    "Can I use a government health card or private insurance?",
    "Choose your scheme or insurance plan when you search. Ask the hospital whether it accepts your plan and offers cashless treatment.",
  ],
  [
    "Can I help someone in another city?",
    "Yes. Choose ‘Help someone else’ and enter their location. You can search without their insurance details.",
  ],
  [
    "Do I need an app or an account?",
    "No. You can search in your browser. With an account, you can save family profiles and insurance details so they’re handy in an emergency.",
  ],
  [
    "What if I can’t reach a hospital?",
    "Try another nearby hospital or widen your search.",
  ],
];
export default function Home() {
  return (
    <HomeMotion>
      <div className="lilac">
        <section className="wrap hero">
          <div className="hero-copy">
            <h1>
              When every second{" "}
              <span>
                counts.
                <svg
                  viewBox="0 0 220 20"
                  aria-hidden="true"
                  preserveAspectRatio="none"
                >
                  <path d="M4 16Q78 -6 215 9Q151 5 20 20Z" fill="#94c648" />
                </svg>
              </span>
            </h1>
            <p className="lead">
              Find hospitals near the patient and compare travel times.
            </p>
            <div className="hero-actions">
              <Link className="btn" href="/emergency/">
                Find emergency care
              </Link>
              <WhatsApp />
            </div>
            <small>
              <Check size={16} aria-hidden="true" /> No sign-in or app download
              needed.
            </small>
          </div>
          <Network />
        </section>
      </div>
      <div className="bg-green" id="how">
        <ol className="wrap steps">
          {(
            [
              [MapPin, "Enter the patient’s location"],
              [AudioLines, "Choose the care needed"],
              [ListChecks, "Compare hospitals"],
            ] as const
          ).map(([Icon, title], i) => (
            <li key={i}>
              <Icon aria-hidden="true" strokeWidth={1.6} />
              <span>
                <small>0{i + 1}</small>
                {title}
              </span>
              {i < 2 && (
                <i aria-hidden="true">
                  <ArrowRight />
                </i>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className="lavender" id="story">
        <section className="wrap section story">
          <div className="story-layout">
            <div className="story-art">
              <p className="eyebrow">Our story</p>
              <h2>Helping from another state</h2>
              <div>
                <Art
                  name="story"
                  alt="A ribbon connects loved ones coordinating care from different places"
                />
              </div>
              <p className="caption">
                Find care for loved ones in another city or state.
              </p>
            </div>
            <Timeline>
              {story.map(([title, copy], i) => (
                <li key={title}>
                  <h3>
                    <span className="display">0{i + 1}</span>
                    {title}
                  </h3>
                  <p>{copy}</p>
                </li>
              ))}
            </Timeline>
          </div>
        </section>
      </div>
      <section className="wrap section problem">
        <h2>What families need to know</h2>
        <div className="barriers">
          {barriers.map(([title, copy, tone], i) => (
            <article key={title}>
              <div className={tone}>
                {i === 0 ? (
                  <Hospital />
                ) : i === 1 ? (
                  <BadgeIndianRupee />
                ) : (
                  <HeartHandshake />
                )}
              </div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap section services">
        <h2>What would you like to do?</h2>
        <div className="service-grid">
          <article className="mint">
            <h3>Find a hospital</h3>
            <p>Search by area, city or PIN code.</p>
            <div>
              <Art
                name="services"
                alt="A hospital bed, a patient and a doctor on connected puzzle pieces"
              />
            </div>
            <Link href="/emergency/" className="btn">
              Find hospitals
            </Link>
          </article>
          <div>
            <article className="lilac">
              <Art name="wallet" sizes="25vw" />

              <h3>Health Wallet</h3>
              <p>Keep health cards and insurance details together.</p>
              <Link href="/wallet/" className="btn outline-btn">
                Open Health Wallet
              </Link>
            </article>
            <article className="peach">
              <Art name="caregiver" sizes="25vw" />

              <h3>Help someone else</h3>
              <p>Search near a family member or friend, wherever you are.</p>
              <Link href="/caregiver/" className="btn outline-btn">
                Find care for someone else
              </Link>
            </article>
          </div>
        </div>
      </section>
      <section className="wrap section trust">
        <div>
          <h2>Know before you go</h2>
          <p>Check with the hospital about beds, doctors and costs.</p>
        </div>
        <div className="lavender">
          <article className="example-reply">
            <h3>How to read a hospital reply</h3>
            <span className="example-marker">Example reply</span>
            <h3>Lakeview Medical Centre</h3>
            <small>Government · 4.2 km</small>
            <Status tone="yes">Bed available when the hospital replied</Status>
            <Status>Doctor availability unconfirmed</Status>
            <Status>Health card acceptance unconfirmed</Status>
            <small>Source: an illustrative admissions-desk reply</small>
            <p>Availability can change. Confirm admission with the hospital.</p>
          </article>
        </div>
      </section>
      <div className="lilac">
        <section className="wrap section reasons">
          <h2>How SETU helps</h2>
          <div>
            {reasons.map(([title, copy]) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
      <div className="lavender">
        <section className="wrap section faq" id="faq">
          <div>
            <p className="eyebrow">Ask SETU</p>
            <h2>Have a question?</h2>
            <p>Ask about hospitals, health cards or using SETU.</p>
            <AskTrigger className="btn">Chat with SETU</AskTrigger>
            <div className="assistance-art" aria-hidden="true">
              <div className="assistance-phone">
                <span className="phone-speaker" />
                <strong>setu.</strong>
                <span className="phone-message">How can I help?</span>
                <span className="phone-message reply">Find care nearby</span>
                <span className="phone-line" />
                <span className="phone-line short" />
              </div>
            </div>
          </div>
          <div>
            <h2>Common questions</h2>
            {questions.map(([q, a], i) => (
              <details
                id={
                  "faq-" +
                  [
                    "emergency-services",
                    "maps",
                    "bed-reservation",
                    "coverage",
                    "remote-care",
                    "account",
                    "unanswered",
                  ][i]
                }
                open={i === 0}
                key={q}
              >
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </HomeMotion>
  );
}
