"use client";
import { useState } from "react";
import WhatsAppIcon from "./WhatsAppIcon";
import { Dialog } from "./Site";
import dynamic from "next/dynamic";
const WhatsAppDemo = dynamic(() => import("./WhatsAppDemo"), {
  loading: () => <p role="status">Loading WhatsApp preview…</p>,
});
export default function WhatsApp() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="text-link whatsapp-share"
        onClick={() => setOpen(true)}
        aria-label="Chat on WhatsApp"
        title="Chat on WhatsApp"
      >
        <WhatsAppIcon /> Chat on WhatsApp
      </button>
      {open && (
        <Dialog className="wa-demo-dialog" title="SETU on WhatsApp" close={() => setOpen(false)}>
          <WhatsAppDemo />
        </Dialog>
      )}
    </>
  );
}
