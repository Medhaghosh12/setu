export type PatientDetails = { patientName?: string; patientAge?: number };

export function validPatientDetails(value: {
  patientName?: unknown;
  patientAge?: unknown;
}) {
  const name = value.patientName;
  return (
    (name === undefined ||
      (typeof name === "string" &&
        name.length <= 100 &&
        (!name.trim() ||
          (/^[\p{L}\p{M} .’'-]+$/u.test(name) && /\p{L}/u.test(name))))) &&
    (value.patientAge === undefined ||
      (typeof value.patientAge === "number" &&
        Number.isInteger(value.patientAge) &&
        value.patientAge >= 0 &&
        value.patientAge <= 120))
  );
}
