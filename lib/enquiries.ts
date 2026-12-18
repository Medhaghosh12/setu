import type { RequestData } from "./demo";

export type Preferences = Pick<
  RequestData,
  "context" | "specialty" | "bed" | "coverage"
> & { language: "English" | "Hindi" };
export const fields = {
  emergency: "Emergency intake",
  capability: "Assessment now",
  bed: "Requested bed now",
  scheme: "Plan accepted",
  cashless: "Cashless possible",
  approval: "Prior approval needed",
  deposit: "Estimated deposit",
  cashless_deposit: "Deposit applies to cashless",
};
export type Answers = Partial<
  Record<keyof typeof fields, "yes" | "no" | number>
>;
export const states = {
  unsent: "No call made",
  reserved: "Submitting",
  submitted: "Awaiting connection",
  connected: "Demo in progress",
  ended: "Call ended",
  failed: "Call failed",
  busy: "Busy",
  "no-answer": "No answer",
  uncertain: "Status unconfirmed",
};
export type Listing = { name: string; attribution?: string[] };
export type Item = {
  id: string;
  favourite?: boolean;
  position: number;
  name: string | null;
  state: keyof typeof states;
  updated: string | null;
  answers: Answers | null;
};
export type Saved = {
  id: string;
  created: string;
  preferences: Preferences;
  source: "google" | "directory";
  items: Item[];
};
export type Account = {
  id: string;
  admin: boolean;
  allowed: boolean;
  enabled: boolean;
  searches: Saved[];
  more?: boolean;
  delegated: string[];
};
export type Receipt = { payload: string; signature: string };
export type VoiceCheck = {
  region?: "Singapore" | "Mumbai";
  inventoryStatus?: number;
  accountStatus?: number;
  inventory:
    | "unconfigured"
    | "denied"
    | "unavailable"
    | "empty"
    | "listed"
    | "mismatch"
    | "matched";
  caller: boolean;
  agent: boolean;
  flow: boolean;
  recipient: boolean;
  webhook: boolean;
  limit: boolean;
};
