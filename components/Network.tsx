"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { motion, useInView } from "motion/react";
import {
  MousePointerClick,
  MapPin,
  ListChecks,
  PhoneCall,
  RotateCcw,
  X,
} from "lucide-react";
import Art from "./Art";
import { useReducedMotionPreference } from "./HomeMotion";
import WhatsAppIcon from "./WhatsAppIcon";

// All coordinates share the illustration's viewBox. The network explains the
// journey and never indicates the status of an individual enquiry.
const connections = [
  { path: "M174 245 C105 218 92 174 105 139", delay: 0 },
  { path: "M105 139 C166 19 265 164 344 107", delay: 0.48 },
  { path: "M344 107 C411 55 434 42 492 65", delay: 1.96 },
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
// The SVG and the native buttons use the same coordinates, in reading order.
const stops = [
  {
    title: "Where is care needed?",
    detail: "Enter the patient’s area, city or PIN code and choose the care needed.",
    x: 105,
    y: 139,
    radius: 30,
    at: 0.52,
    lines: [0, 1],
    icon: <MapPin x={-14} y={-14} size={28} strokeWidth={1.9} />,
  },
  {
    title: "Find nearby hospitals",
    detail: "Discover real hospitals near the patient, ordered by estimated travel time.",
    x: 344,
    y: 107,
    radius: 51,
    at: 1.04,
    lines: [1, 2, 3],
    icon: (
      <>
        <circle r="62" fill="none" stroke="#b9a0e3" strokeWidth="2" />
        <image
          x="-32"
          y="-29"
          width="47"
          height="60"
          href="/art/AubergineRibbon.svg"
        />
        <image
          x="-15"
          y="-29"
          width="47"
          height="60"
          href="/art/GreenRibbon.svg"
        />
      </>
    ),
  },
  {
    title: "Enquire about care",
    detail:
      "Let AI ask about beds, doctors, support, health card or insurance acceptance and costs, based on your selected preferences.",
    x: 616,
    y: 157,
    radius: 37,
    at: 1.88,
    lines: [3, 4],
    icon: <PhoneCall x={-18} y={-18} size={36} strokeWidth={1.8} />,
  },
  {
    title: "Compare hospitals",
    detail: "Compare enquiry responses side by side and see which hospital matches more of your requested preferences. Unclear answers stay unconfirmed.",
    x: 688,
    y: 76,
    radius: 23,
    at: 2.32,
    lines: [4],
    icon: <ListChecks x={-12} y={-12} size={24} strokeWidth={1.9} />,
  },
  {
    title: "Share comparison on WhatsApp",
    detail: "Review a summary of the hospital responses, contact details and map links, then choose a recipient and send it in WhatsApp.",
    x: 492,
    y: 65,
    radius: 30,
    at: 2.56,
    lines: [2, 4, 5],
    green: true,
    icon: (
      <g transform="translate(-18 -18)">
        <WhatsAppIcon size={36} />
      </g>
    ),
  },
];

function position({ x, y, radius }: (typeof stops)[number]) {
  return {
    "--node-x": (100 * x) / 780 + "%",
    "--node-y": (100 * y) / 574 + "%",
    "--node-size": (200 * radius) / 780 + "%",
  } as CSSProperties;
}

function Stop({
  stop,
  play,
  highlighted,
}: {
  stop: (typeof stops)[number];
  play: boolean;
  highlighted: boolean;
}) {
  const { x, y, radius, green, at, icon } = stop;
  const colour = green ? "#245b3c" : "#38265c";
  return (
    <g transform={`translate(${x} ${y})`} color={colour}>
      {play && (
        <motion.circle
          r={radius}
          stroke={green ? "#548739" : "#8057bc"}
          strokeWidth="2"
          fill="none"
          initial={{ opacity: 0, scale: 1 }}
          animate={{ opacity: [0, 0.62, 0], scale: [1, 1.16, 1.58] }}
          transition={{ delay: at, duration: 0.66, ease: "easeOut" }}
        />
      )}
      <motion.g
        className={highlighted ? "network-stop highlighted" : "network-stop"}
        initial={{ scale: 1 }}
        animate={play ? { scale: [1, 1.13, 0.985, 1] } : undefined}
        transition={{
          delay: at,
          duration: 0.48,
          times: [0, 0.36, 0.76, 1],
          ease: "easeInOut",
        }}
      >
        <circle
          r={radius}
          fill={green ? "#e5f4d6" : "#fffdf8"}
          stroke={colour}
          strokeWidth="2.5"
        />
        {icon}
      </motion.g>
    </g>
  );
}

export default function Network() {
  const reduced = useReducedMotionPreference();
  const [run, replay] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const panelId = useId();
  const network = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const visible = useInView(network, { once: true, amount: 0.15 });
  const play = visible && !reduced;
  const selected = open === null ? null : stops[open];
  const preview = hover ?? focus ?? open;

  function close() {
    setOpen(null);
    trigger.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (open === null) return;
    // On shorter screens the icon can be visible while its explanation is below the fold.
    panel.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    function outside(event: Event) {
      const target = event.target;
      if (
        target instanceof Element &&
        network.current?.contains(target) &&
        target.closest(".network-node, .network-note")
      )
        return;
      setOpen(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div
      className={selected ? "network exploring" : "network"}
      ref={network}
      role="group"
      aria-label="Explore how SETU works"
    >
      <div className="scene">
        <Art
          name="hero"
          priority
          sizes="(max-width: 760px) 100vw, 55vw"
          alt="A caregiver makes a phone call while paramedics attend to a patient."
        />
      </div>
      <svg
        key={play ? run : "still"}
        className="routes"
        viewBox="0 0 780 574"
        aria-hidden="true"
      >
        <g
          fill="none"
          stroke="#7955ae"
          strokeWidth="2.3"
          strokeDasharray="3 8"
          strokeLinecap="round"
        >
          {connections.map(({ path }, index) => (
            <path
              key={path}
              d={path}
              className={
                preview !== null && stops[preview].lines.includes(index)
                  ? "highlighted"
                  : undefined
              }
            />
          ))}
        </g>
        {play && (
          <g className="travellers">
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
        {stops.map((stop, index) => (
          <Stop
            key={stop.title}
            stop={stop}
            play={play}
            highlighted={preview === index || open === index}
          />
        ))}
        <path
          fill="#7350ad"
          d="M230 40q1 15 15 16-14 1-15 16-1-15-15-16 14-1 15-16M737 185q1 12 12 13-11 1-12 13-1-12-12-13 11-1 12-13"
        />
        <path
          fill="#fffdf8"
          d="M47 320q1 15 15 16-14 1-15 16-1-15-15-16 14-1 15-16M537 185q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11"
        />
      </svg>
      {stops.map((stop, index) => (
        <button
          key={stop.title}
          className="network-node"
          type="button"
          style={position(stop)}
          aria-label={`Step ${index + 1} of ${stops.length}. ${stop.title}`}
          aria-expanded={open === index}
          aria-controls={panelId}
          aria-describedby={open === index ? panelId + "-detail" : undefined}
          onPointerEnter={(event) => {
            if (event.pointerType !== "touch") setHover(index);
          }}
          onPointerLeave={() => setHover(null)}
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) setFocus(index);
          }}
          onBlur={() => setFocus(null)}
          onClick={(event) => {
            trigger.current = event.currentTarget;
            setOpen(open === index ? null : index);
          }}
        />
      ))}
      {!selected && (
        <span className="network-hint" aria-hidden="true">
          <MousePointerClick size={16} />
          Choose an icon to see how SETU works.
        </span>
      )}
      <div
        className="network-anchor"
        style={selected ? position(selected) : undefined}
        aria-live="polite"
        aria-atomic="true"
      >
        <div
          ref={panel}
          className="network-note"
          id={panelId}
          hidden={!selected}
        >
          {selected && open !== null && (
            <div key={selected.title} className="network-copy">
              <span>
                Step {open + 1} of {stops.length}
              </span>
              <h2>{selected.title}</h2>
              <p id={panelId + "-detail"}>{selected.detail}</p>
            </div>
          )}
          <button
            type="button"
            aria-label="Close step"
            className="network-close icon"
            onClick={close}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {!reduced && (
        <button
          type="button"
          className="network-replay icon"
          aria-label="Replay tour"
          title="Replay tour"
          onClick={() => replay(run + 1)}
        >
          <RotateCcw size={18} />
        </button>
      )}
    </div>
  );
}
