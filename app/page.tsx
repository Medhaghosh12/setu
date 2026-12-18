import Network from "@/components/Network";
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
    "A sudden emergency",
    "A mother in West Bengal experiences a stroke while her son is studying in Bengaluru.",
  ],
  [
    "Finding the right facility",
    "He needs a hospital with appropriate stroke care, a bed and a manageable admission cost.",
  ],
  [
    "Calls, one after another",
    "He contacts hospitals individually to ask about beds and Swasthya Sathi acceptance. Distance and uncertainty complicate the decision.",
  ],
  [
    "What SETU would change",
    "One request would organise hospital discovery, coverage enquiries and reported responses, allowing him to compare options and coordinate remotely.",
  ],
];
const barriers = [
  [
    "Where can we go?",
    "A nearby facility may not have the required specialty or capacity.",
    "lilac",
  ],
  [
    "Can we afford it?",
    "Scheme acceptance, eligibility and admission deposits may require separate enquiries.",
    "peach",
  ],
  [
    "Who can coordinate?",
    "A caregiver may be far away, calling several facilities under stress.",
    "mint",
  ],
];
const reasons = [
  [
    "One request, multiple enquiries",
    "Ask several facilities about availability in a single request.",
  ],
  [
    "Coverage-aware navigation",
    "Consider government schemes, private insurance and cost preferences without delaying urgent care.",
  ],
  [
    "Built for remote caregivers",
    "Search near the patient from wherever you are.",
  ],
  [
    "Clarity about what’s known",
    "See what staff reported, when it was reported, and what is still unknown.",
  ],
];
const questions = [
  [
    "How is SETU different from calling 108 or 112?",
    "108 (where available) and 112 connect you with emergency response services. SETU is a complementary navigation tool for hospital discovery, staff-reported availability, scheme enquiries and caregiver coordination. For serious or life-threatening emergencies, call emergency services immediately. Never wait for SETU.",
  ],
  [
    "Why use SETU instead of a map or hospital directory?",
    "A directory helps locate facilities. SETU is designed to coordinate enquiries about treatment capability, reported beds, coverage and potential deposits, and bring the responses together with their source and time.",
  ],
  [
    "Does SETU guarantee a bed or admission?",
    "No. A staff-reported bed is a time-sensitive indication, not a reservation. Admission decisions and clinical suitability remain with the hospital.",
  ],
  [
    "Can I use my Swasthya Sathi card or private insurance?",
    "Select a scheme or a sample insurance card for demo enquiries. Eligibility, scheme portability and cashless approval require official confirmation. Please use fictional documents only.",
  ],
  [
    "Can I help a family member in another city?",
    "Yes. Choose Help someone else and enter the patient’s location. You can select a sample coverage card or skip coverage entirely.",
  ],
  [
    "Do I have to download an app or create an account?",
    "You can search as a guest. Sign in to save shortlists with fictional preferences. Sample documents stay on this device. After comparing replies, you can try a sample WhatsApp draft.",
  ],
  [
    "What happens if no hospital answers?",
    "SETU shows the enquiry as unanswered or unknown. Available results can be viewed as they arrive. In an emergency, contact 112 or 108 where available and follow professional guidance.",
  ],
  [
    "Where can I use SETU?",
    "You can search our partial Indian hospital directories by area or PIN. Nearby search and travel estimates require Google Maps. Enquiries use fictional facilities in a separate demo.",
  ],
];
export default function Home() {
  return (
    <div className="home">
      <div className="lilac">
        <section className="wrap hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <Activity aria-hidden="true" size={23} /> Here for the moments
              that matter
            </p>
            <h1>
              You don’t have to
              <br />
              find care{" "}
              <span>
                alone.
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
              Find nearby hospitals, ask about beds and coverage, and compare
              replies in one place.
            </p>
            <div className="hero-actions">
              <Link className="btn" href="/emergency/">
                Find emergency care →
              </Link>
              <WhatsApp />
            </div>
            <small>
              <Check size={16} aria-hidden="true" /> Demo only · No sign-in or
              app download needed.
            </small>
          </div>
          <Network />
        </section>
      </div>
      <div className="bg-green" id="how">
        <ol className="wrap steps">
          {(
            [
              [MapPin, "Share your location"],
              [AudioLines, "Let SETU coordinate"],
              [ListChecks, "See your options"],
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
              <h2>When you’re miles away, care shouldn’t feel out of reach.</h2>
              <div>
                <Art
                  name="story"
                  alt="A ribbon connects a son studying in Bengaluru and his mother in West Bengal"
                />
              </div>
              <p className="caption">
                Bengaluru <ArrowRight aria-hidden="true" size={18} /> West
                Bengal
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
        <p className="eyebrow">The gap SETU is designed to address</p>
        <h2>Finding care is more than finding a hospital.</h2>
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
        <p className="eyebrow">Choose how we can help</p>
        <h2>Care has many starting points.</h2>
        <div className="service-grid">
          <article className="mint">
            <h3>Find the right next step.</h3>
            <div>
              <Art
                name="services"
                alt="A hospital bed, a patient and a doctor on connected puzzle pieces"
              />
            </div>
            <Link href="/emergency/" className="btn">
              Explore hospitals →
            </Link>
          </article>
          <div>
            <article className="lilac">
              <Art name="wallet" sizes="25vw" />
              <p className="eyebrow">Health wallet</p>
              <h3>Your coverage, ready when needed.</h3>
              <p>Keep health cards and insurance information organised.</p>
              <Link href="/wallet/" className="btn outline-btn">
                Open health wallet
              </Link>
            </article>
            <article className="peach">
              <Art name="caregiver" sizes="25vw" />
              <p className="eyebrow">Care from afar</p>
              <h3>Be there, even from far away.</h3>
              <p>Coordinate a search for a family member in another city.</p>
              <Link href="/caregiver/" className="btn outline-btn">
                Help someone else
              </Link>
            </article>
          </div>
        </div>
      </section>
      <section className="wrap section trust">
        <div>
          <p className="eyebrow">Reading a response</p>
          <h2>What did the hospital report?</h2>
          <p>
            Check the source and time of each reply. A reported bed doesn’t
            reserve it for you. Confirm cashless eligibility with the hospital.
          </p>
        </div>
        <div className="lavender">
          <article className="card">
            <h3>Lakeview Medical Centre</h3>
            <small>Government · 4.2 km · Demo data</small>
            <Status tone="yes">Bed reported available</Status>
            <p>Scheme: Staff report acceptance</p>
            <small>Deposit: Not confirmed</small>
            <small>
              Illustrative report · 2 min ago · Admission not guaranteed
            </small>
          </article>
        </div>
      </section>
      <div className="lilac">
        <section className="wrap section reasons">
          <p className="eyebrow">Why SETU</p>
          <h2>Built around the questions families actually ask.</h2>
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
      <section className="wrap section faq" id="faq">
        <div>
          <p className="eyebrow">Common questions</p>
          <h2>A little more clarity.</h2>
          <p>What SETU can help with, and what it cannot promise.</p>
        </div>
        <div>
          {questions.map(([q, a], i) => (
            <details open={i === 0} key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
