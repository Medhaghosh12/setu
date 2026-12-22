import Link from "next/link";
import { Intro } from "@/components/Ui";
export default function Privacy() {
  return (
    <>
      <Intro
        title="Privacy Policy"
        copy="How SETU currently handles your information."
      />
      <article className="wrap section stack policy-content">
        <h2>Health Wallet</h2>
        <p>
          Documents and entered card details are stored in this browser. Anyone
          using the same browser profile can access them. Delete individual
          documents in Health Wallet or clear site data to remove them. They are
          not synchronised with your account.
        </p>
        <h2>Location and hospital search</h2>
        <p>
          SETU sends the patient’s search location and search preferences to its
          discovery service. Google Maps may receive locations for address
          suggestions, hospital discovery and route estimates. Device location
          is requested only when you choose the location action.
        </p>
        <h2>Your account and enquiries</h2>
        <p>
          Optional patient name and age are saved with the enquiry in your
          signed-in account. Supplied name and age are included in the voice
          enquiry context and disclosed only when the confirmed hospital asks.
          Leaving a field blank does not block search. Guest form details remain
          in this browser session until you sign in and save. Do not enter
          policy numbers or identification numbers in the name field.
        </p>
        <p>
          Saved enquiries, care profiles and preferences are associated with
          your signed-in account. Browser voice conversations send the reviewed
          practice case and your audio to ElevenLabs. Only use fictional
          information in practice conversations. Telephone calling uses the
          configured test recipient.
        </p>
        <h2>Sharing and permissions</h2>
        <p>
          WhatsApp links open only when selected. Automatic delivery is not
          currently connected. You can decline microphone and device location
          permissions and continue with text and manual location entry.
        </p>
        <Link className="btn" href="/wallet/">
          Manage Health Wallet
        </Link>
        <p>
          Contact and account-deletion request details are pending configuration
          by the SETU operator.
        </p>
      </article>
    </>
  );
}
