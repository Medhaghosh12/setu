export const plans = [
  "Swasthya Sathi",
  "Ayushman Bharat PM-JAY",
  "Activ One",
  "Care Supreme",
  "CGHS",
  "Optima Secure",
  "ReAssure 2.0 / 3.0",
] as const;
export type Point = { latitude: number; longitude: number };
export type Query = {
  location: string;
  plan: string;
  preference: string;
  expanded?: boolean;
  radiusM?: number;
};
export type Evidence = {
  directory: string;
  date: string;
  url: string;
  reference: string;
  notes: string;
};
export type Facility = {
  id: string;
  name: string;
  address: string;
  pin: string;
  area: string;
  owner: string;
  coordinates?: Point;
  phone?: string;
  website?: string;
  maps?: string;
  rating?: number;
  reviewCount?: number;
  reviewsUrl?: string;
  attribution?: string[];
  distanceM?: number;
  durationSec?: number;
  scope: "pin" | "locality" | "area" | "nearby";
  listing?: Evidence;
  evidence?: Evidence;
};
export type Discovery = {
  categoryUnconfirmed?: boolean;
  receipt?: import("../enquiries").Receipt;
  source: "google" | "directory";
  location: string;
  found: number;
  results: Facility[];
  plan: string;
  partial?: boolean;
  routeIssue?: boolean;
  directoryIssue?: boolean;
};
export class SearchFailure extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
export const coordinates = (value: string) => {
  const m = value.match(
    /^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/,
  );
  return m ? { latitude: Number(m[1]), longitude: Number(m[2]) } : null;
};
export const trustedLink = (value: unknown) => {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {}
};
