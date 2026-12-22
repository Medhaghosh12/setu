"use client";
import { useState } from "react";
import WhatsAppIcon from "./WhatsAppIcon";
import { Dialog } from "./Site";
export default function WhatsApp() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="text-link whatsapp-share"
        onClick={() => setOpen(true)}
      >
        <WhatsAppIcon /> Share SETU on WhatsApp
      </button>
      {open && (
        <Dialog title="Share SETU" close={() => setOpen(false)}>
          <p>Only the SETU homepage link will be shared.</p>
          <a
            className="btn"
            href={
              "https://wa.me/?text=" +
              encodeURIComponent(
                "Find care with SETU: " + location.origin + "/",
              )
            }
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            Open WhatsApp
          </a>
          <button className="text-link" onClick={() => setOpen(false)}>
            Cancel
          </button>
        </Dialog>
      )}
    </>
  );
}
