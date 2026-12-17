"use client";
import { useState } from "react";
import WhatsAppIcon from "./WhatsAppIcon";
import { Dialog } from "./Site";
export default function WhatsApp() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn outline-btn" onClick={() => setOpen(true)}>
        <WhatsAppIcon /> Use WhatsApp
      </button>
      {open && (
        <Dialog title="Share SETU" close={() => setOpen(false)}>
          <p>
            WhatsApp enquiries aren’t connected in this demo. You can share the
            homepage link with a caregiver. No search details will be included.
          </p>
          <a
            className="btn"
            href={
              "https://wa.me/?text=" +
              encodeURIComponent("Explore the SETU demo " + location.origin)
            }
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            Share via WhatsApp
          </a>
        </Dialog>
      )}
    </>
  );
}
