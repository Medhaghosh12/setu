import {
  type Point,
  type Facility,
  coordinates,
  SearchFailure,
  trustedLink,
} from "./types.ts";
type Json = Record<string, unknown>;
function obj(v: unknown): Json {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Json)
    : {};
}
function str(v: unknown) {
  return typeof v === "string" ? v.trim() : "";
}
function list(v: unknown) {
  return Array.isArray(v) ? v.map(obj) : [];
}
// Only expose fixed labels. Provider messages and URLs can contain sensitive data.
export class MapsFailure extends SearchFailure {
  readonly service: string;
  readonly reason: string;
  constructor(service: string, reason: string) {
    super("provider");
    this.service = service;
    this.reason = reason;
  }
}
function failure(service: string, data: unknown, httpStatus?: number): never {
  const result = obj(data);
  const error = obj(result.error);
  const reasons = list(error.details).map((detail) => detail.reason);
  const known = [
    "API_KEY_INVALID",
    "API_KEY_SERVICE_BLOCKED",
    "API_KEY_IP_ADDRESS_BLOCKED",
    "API_KEY_HTTP_REFERRER_BLOCKED",
    "API_KEY_ANDROID_APP_BLOCKED",
    "API_KEY_IOS_APP_BLOCKED",
    "SERVICE_DISABLED",
    "BILLING_DISABLED",
    "CONSUMER_INVALID",
    "RATE_LIMIT_EXCEEDED",
    "QUOTA_EXCEEDED",
  ].find((reason) => reasons.includes(reason));
  const message = str(result.error_message || error.message);
  const status = str(result.status || error.status);
  const category =
    known ||
    (/billing/i.test(message)
      ? "BILLING"
      : /refer+er/i.test(message)
        ? "REFERRER"
        : /IP address/i.test(message)
          ? "IP_RESTRICTION"
          : /provided API key is invalid|API key not valid/i.test(message)
            ? "API_KEY_INVALID"
            : /not authorized to use this service|not activated/i.test(message)
              ? "API_NOT_AUTHORIZED"
              : [
                    "REQUEST_DENIED",
                    "OVER_DAILY_LIMIT",
                    "OVER_QUERY_LIMIT",
                    "INVALID_REQUEST",
                    "PERMISSION_DENIED",
                    "RESOURCE_EXHAUSTED",
                    "INVALID_ARGUMENT",
                    "UNAVAILABLE",
                  ].includes(status)
                ? status
                : "UNKNOWN");
  console.warn("SETU_MAPS", service, category, httpStatus ?? 0);
  throw new MapsFailure(service, category);
}
function point(v: Json): Point | null {
  const { latitude, longitude } = v;
  return typeof latitude === "number" &&
    typeof longitude === "number" &&
    latitude >= 6 &&
    latitude <= 38 &&
    longitude >= 68 &&
    longitude <= 98
    ? { latitude, longitude }
    : null;
}
// Maps sometimes labels individual doctors, departments and transport services
// as hospitals. Require both a hospital category and an institution name.
const hospitalTypes = ["hospital", "general_hospital"];
function isHospital(name: string, primaryType: unknown) {
  if (!hospitalTypes.includes(str(primaryType))) return false;
  if (
    /\b(?:ambulances?|departments?|dept|pharmac(?:y|ies)|medical store|consultant|consultation|blood bank|opd|parking|doctors?|mri|scan cent(?:re|er))\b/i.test(
      name,
    )
  )
    return false;
  return /\b(?:hospitals?|medical college|medical cent(?:re|er)|institute of medical sciences|trauma cent(?:re|er)|nursing home|aiims)\b|अस्पताल|হাসপাতাল|ಆಸ್ಪತ್ರೆ|மருத்துவமனை|ఆసుపత్రి|ആശുപത്രി/iu.test(
    name,
  );
}
function component(address: Json[], type: string, short = false) {
  const row = address.find(
    (r) => Array.isArray(r.types) && r.types.includes(type),
  );
  return row
    ? str(
        short
          ? (row.shortText ?? row.short_name)
          : (row.longText ?? row.long_name),
      )
    : "";
}

export function googleProvider(
  key: string,
  signal: AbortSignal,
  send: typeof fetch = fetch,
) {
  async function call(
    url: string,
    body?: unknown,
    mask?: string,
  ): Promise<unknown> {
    const service = url.includes("maps.googleapis.com/maps/api/geocode")
      ? "geocode"
      : url.includes("places:autocomplete")
        ? "autocomplete"
        : url.includes("places:searchNearby")
          ? "nearby"
          : "routes";
    const res = await send(url, {
      method: body ? "POST" : "GET",
      signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      headers: body
        ? {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": mask!,
          }
        : {},
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      cache: "no-store",
    }).catch(() => {
      console.warn("SETU_MAPS", service, "NETWORK_OR_TIMEOUT", 0);
      throw new MapsFailure(service, "NETWORK_OR_TIMEOUT");
    });
    if (!res.ok)
      failure(service, await res.json().catch(() => null), res.status);
    return res.json();
  }
  async function suggest(input: string) {
    const response = obj(
      await call(
        "https://places.googleapis.com/v1/places:autocomplete",
        { input, includedRegionCodes: ["in"], languageCode: "en" },
        "suggestions.placePrediction.text.text",
      ),
    );
    return list(response.suggestions)
      .map((r) => str(obj(obj(r.placePrediction).text).text))
      .filter((t) => t && t.length <= 150)
      .slice(0, 5);
  }
  async function resolve(location: string) {
    const gps = coordinates(location);
    if (gps && !point(gps)) throw new SearchFailure("india");
    const params = new URLSearchParams({ key, language: "en" });
    if (gps) params.set("latlng", gps.latitude + "," + gps.longitude);
    else {
      params.set("address", location);
      params.set("components", "country:IN");
    }
    const response = obj(
      await call("https://maps.googleapis.com/maps/api/geocode/json?" + params),
    );
    if (response.status === "ZERO_RESULTS") throw new SearchFailure("location");
    if (response.status !== "OK") failure("geocode", response, 200);
    const results = list(response.results);
    const first = results[0];
    if (!first || (!gps && (first.partial_match || results.length !== 1)))
      throw new SearchFailure("ambiguous");
    if (component(list(first.address_components), "country", true) !== "IN")
      throw new SearchFailure("india");
    if (
      !gps &&
      Array.isArray(first.types) &&
      first.types.some(
        (k) => k === "country" || k === "administrative_area_level_1",
      )
    )
      throw new SearchFailure("ambiguous");
    const coords = obj(obj(first.geometry).location);
    const origin =
      gps || point({ latitude: coords.lat, longitude: coords.lng });
    if (!origin) throw new SearchFailure("location");
    return { origin, label: str(first.formatted_address) || location };
  }
  async function nearby(origin: Point, radius: number) {
    const result = await call(
      "https://places.googleapis.com/v1/places:searchNearby",
      {
        includedPrimaryTypes: hospitalTypes,
        maxResultCount: 20,
        // Nearest-first often exhausts the 20 slots with sub-listings of one
        // campus. Retrieve established places and rank by actual routes later.
        rankPreference: "POPULARITY",
        languageCode: "en",
        regionCode: "IN",
        locationRestriction: { circle: { center: origin, radius } },
      },
      "places.id,places.primaryType,places.displayName,places.formattedAddress,places.location,places.addressComponents,places.businessStatus,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.attributions,places.rating,places.userRatingCount,places.googleMapsLinks",
    );
    const data = obj(result);
    if (
      !result ||
      typeof result !== "object" ||
      Array.isArray(result) ||
      ("places" in data && !Array.isArray(data.places)) ||
      data.error
    )
      throw new SearchFailure("provider");
    const rows: (Facility & { state: string })[] = [];
    for (const place of list(data.places)) {
      const parts = list(place.addressComponents);
      const coords = point(obj(place.location)),
        id = str(place.id),
        name = str(obj(place.displayName).text);
      if (
        !id ||
        !coords ||
        !isHospital(name, place.primaryType) ||
        component(parts, "country", true) !== "IN" ||
        place.businessStatus !== "OPERATIONAL"
      )
        continue;
      rows.push({
        id,
        name,
        address: str(place.formattedAddress),
        coordinates: coords,
        area:
          component(parts, "locality") ||
          component(parts, "administrative_area_level_2"),
        state: component(parts, "administrative_area_level_1"),
        owner: "",
        pin: component(parts, "postal_code"),
        phone: str(place.nationalPhoneNumber),
        website: trustedLink(place.websiteUri),
        maps: trustedLink(place.googleMapsUri),
        rating:
          typeof place.rating === "number" &&
          place.rating >= 0 &&
          place.rating <= 5
            ? place.rating
            : undefined,
        reviewCount:
          typeof place.userRatingCount === "number" &&
          Number.isSafeInteger(place.userRatingCount) &&
          place.userRatingCount >= 0
            ? place.userRatingCount
            : undefined,
        reviewsUrl: trustedLink(obj(place.googleMapsLinks).reviewsUri),
        scope: "nearby",
        attribution: list(place.attributions)
          .map((a) => str(a.provider))
          .filter(Boolean),
      });
    }
    return rows;
  }
  async function route(origin: Point, places: Facility[]) {
    const waypoint = (latLng: Point) => ({
      waypoint: { location: { latLng } },
    });
    const data = await call(
      "https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix",
      {
        origins: [waypoint(origin)],
        destinations: places.map((r) => waypoint(r.coordinates!)),
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
      },
      "originIndex,destinationIndex,status,condition,distanceMeters,duration",
    );
    if (!Array.isArray(data)) throw new SearchFailure("routes");
    const rows = list(data);
    for (const [i, place] of places.entries()) {
      const matches = rows.filter(
        (r) => r.originIndex === 0 && r.destinationIndex === i,
      );
      if (matches.length !== 1) continue;
      const r = matches[0],
        status = obj(r.status);
      if (
        !r.status ||
        typeof r.status !== "object" ||
        Array.isArray(r.status) ||
        (status.code !== undefined && status.code !== 0) ||
        r.condition !== "ROUTE_EXISTS"
      )
        continue;
      if (
        typeof r.distanceMeters !== "number" ||
        !Number.isSafeInteger(r.distanceMeters) ||
        r.distanceMeters < 0 ||
        !/^\d+(\.\d+)?s$/.test(str(r.duration))
      )
        continue;
      const seconds = Number(str(r.duration).slice(0, -1));
      if (!Number.isFinite(seconds)) continue;
      place.durationSec = Math.ceil(seconds);
      place.distanceM = r.distanceMeters;
    }
  }
  return { suggest, resolve, nearby, route };
}
