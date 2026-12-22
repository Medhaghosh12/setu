import { Intro } from "@/components/Ui";
export default function Terms() {
  return (
    <>
      <Intro
        title="Terms of Use"
        copy="Current service scope and limitations."
      />
      <article className="wrap section stack policy-content">
        <p>
          SETU helps locate hospitals and organise information. For a
          life-threatening emergency, call 112 immediately.
        </p>
        <p>
          A hospital listing does not establish current bed or doctor
          availability. Reported availability can change. SETU does not reserve
          beds, guarantee admission, diagnose conditions or provide treatment
          decisions.
        </p>
        <p>
          Insurance directory entries do not establish individual eligibility,
          cashless approval or claim approval. Confirm these with the hospital
          and insurer. Deposits and cost estimates are not final bills.
        </p>
        <p>
          Maps, routing, identity and voice services rely on third-party
          providers. Missing or failed responses remain unconfirmed. Practice
          conversations are not hospital confirmations.
        </p>
        <p>
          These service notices describe the current application.
          Operator-approved contractual terms and contact details have not yet
          been supplied.
        </p>
      </article>
    </>
  );
}
