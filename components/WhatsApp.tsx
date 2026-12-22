"use client";
import { useState } from "react";
import WhatsAppIcon from "./WhatsAppIcon";
import { Dialog } from "./Site";
export default function WhatsApp() {
  const [open, setOpen] = useState(false);
  const configured = process.env.NEXT_PUBLIC_SETU_WHATSAPP_URL || "";
  const chatUrl = /^https:\/\/wa\.me\/\d{7,15}(?:\?.*)?$/.test(configured)
    ? configured
    : undefined;
  return (
    <>
      {chatUrl ? (
        <a
          className="text-link whatsapp-share"
          href={chatUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          title="Chat on WhatsApp"
        >
          <WhatsAppIcon /> Chat on WhatsApp
        </a>
      ) : (
        <button
          className="text-link whatsapp-share"
          onClick={() => setOpen(true)}
          aria-label="Chat on WhatsApp"
          title="Chat on WhatsApp"
        >
          <WhatsAppIcon /> Chat on WhatsApp
        </button>
      )}
      {open && (
        <Dialog title="Chat on WhatsApp" close={() => setOpen(false)}>
          <p>
            SETU’s WhatsApp chat is not connected yet. You can search for care
            here using Find emergency care.
          </p>
          <button className="text-link" onClick={() => setOpen(false)}>
            Close
          </button>
        </Dialog>
      )}
    </>
  );
}
