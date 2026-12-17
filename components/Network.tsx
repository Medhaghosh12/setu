"use client";

import { useState, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { Hospital, PhoneCall, RotateCcw } from "lucide-react";
import Art from "./Art";
import WhatsAppIcon from "./WhatsAppIcon";

// All coordinates share the illustration's viewBox. The network explains the
// journey and never indicates the status of an individual enquiry.
const connections = [
  { path: "M174 245 C105 218 92 174 105 139", delay: 0 },
  { path: "M105 139 C166 19 265 164 344 107", delay: 0.48 },
  { path: "M344 107 C411 55 434 42 492 65", delay: 1.12 },
  { path: "M344 107 C411 177 526 110 616 157", delay: 1.25 },
  {
    path: "M616 157 C692 186 732 97 688 76 C633 43 572 97 492 65",
    delay: 1.95,
  },
  {
    path: "M492 65 C418 42 366 164 254 157 C209 154 185 192 186 231",
    delay: 2.65,
  },
];
function subscribe(change: () => void) {
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}
export default function Network() {
  const reduced = useSyncExternalStore(
    subscribe,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
  const [run, replay] = useState(0);
  return (
    <div className="network">
      <div className="scene">
        <Art
          name="hero"
          priority
          sizes="(max-width: 760px) 100vw, 55vw"
          alt="A caregiver makes a phone call while paramedics attend to a patient."
        />
      </div>
      <svg
        className="routes"
        viewBox="0 0 780 574"
        role="img"
        aria-label="How SETU connects a caregiver’s request with hospital enquiries and WhatsApp updates. Illustration only."
      >
        <g
          fill="none"
          stroke="#7955ae"
          strokeWidth="2.3"
          strokeDasharray="3 8"
          strokeLinecap="round"
        >
          {connections.map(({ path }) => (
            <path key={path} d={path} />
          ))}
        </g>
        {!reduced && (
          <g key={run} className="travellers">
            {connections.map(({ path, delay }, i) => (
              <motion.g
                key={path}
                initial={{ opacity: 0 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  offsetDistance: ["0%", "100%"],
                }}
                style={{ offsetPath: 'path("' + path + '")' }}
                transition={{
                  delay,
                  duration: i === 5 ? 1.35 : 0.85,
                  ease: "easeInOut",
                }}
              >
                <circle r="10" fill="#fffdf8" />
                <circle r="6" fill={i > 3 ? "#48852c" : "#5a36a0"} />
              </motion.g>
            ))}
          </g>
        )}
        <g strokeWidth="2.5" stroke="#38265c" fill="#fffdf8">
          <circle cx="105" cy="139" r="30" />
          <circle cx="492" cy="65" r="30" fill="#e5f4d6" stroke="#245b3c" />
          <circle cx="616" cy="157" r="37" />
          <circle cx="688" cy="76" r="23" />
        </g>
        <PhoneCall x={91} y={125} size={28} strokeWidth={1.9} />
        <g transform="translate(474 47)" color="#245b3c">
          <WhatsAppIcon size={36} />
        </g>
        <Hospital x={596} y={136} size={41} strokeWidth={1.8} />
        <Hospital x={676} y={64} size={24} strokeWidth={1.9} />
        <g className="hub">
          <circle
            cx="344"
            cy="107"
            r="62"
            fill="none"
            stroke="#b9a0e3"
            strokeWidth="2"
          />
          <circle
            cx="344"
            cy="107"
            r="51"
            fill="#fffdf8"
            stroke="#38265c"
            strokeWidth="3"
          />
          <image
            x="312"
            y="78"
            width="47"
            height="60"
            href="/art/AubergineRibbon.svg"
          />
          <image
            x="329"
            y="78"
            width="47"
            height="60"
            href="/art/GreenRibbon.svg"
          />
        </g>
        <path
          fill="#7350ad"
          d="M230 40q1 15 15 16-14 1-15 16-1-15-15-16 14-1 15-16M737 185q1 12 12 13-11 1-12 13-1-12-12-13 11-1 12-13"
        />
        <path
          fill="#fffdf8"
          d="M47 320q1 15 15 16-14 1-15 16-1-15-15-16 14-1 15-16M537 185q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11"
        />
      </svg>
      {!reduced && (
        <button
          type="button"
          className="network-replay icon"
          aria-label="Replay the care network animation"
          title="Replay animation"
          onClick={() => replay(run + 1)}
        >
          <RotateCcw size={18} />
        </button>
      )}
    </div>
  );
}
