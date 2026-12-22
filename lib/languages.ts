export const languages = [
  ["en", "English", "English"],
  ["hi", "Hindi", "हिन्दी"],
  ["bn", "Bengali", "বাংলা"],
  ["kn", "Kannada", "ಕನ್ನಡ"],
  ["ta", "Tamil", "தமிழ்"],
  ["te", "Telugu", "తెలుగు"],
  ["mr", "Marathi", "मराठी"],
  ["as", "Assamese", "অসমীয়া"],
  ["brx", "Bodo", "बर’"],
  ["doi", "Dogri", "डोगरी"],
  ["gu", "Gujarati", "ગુજરાતી"],
  ["ks", "Kashmiri", "کٲشُر"],
  ["kok", "Konkani", "कोंकणी"],
  ["mai", "Maithili", "मैथिली"],
  ["ml", "Malayalam", "മലയാളം"],
  ["mni", "Manipuri (Meitei)", "মৈতৈলোন্ / ꯃꯤꯇꯩꯂꯣꯟ"],
  ["ne", "Nepali", "नेपाली"],
  ["or", "Odia", "ଓଡ଼ିଆ"],
  ["pa", "Punjabi", "ਪੰਜਾਬੀ"],
  ["sa", "Sanskrit", "संस्कृत भाषा"],
  ["sat", "Santali", "ᱥᱟᱱᱛᱟᱲᱤ"],
  ["sd", "Sindhi", "سنڌي"],
  ["ur", "Urdu", "اردو"],
] as const;
export type LanguageCode = (typeof languages)[number][0];
export const languageAliases: Record<string, string> = {
  bn: "bangla bengali",
  hi: "hindi hindustani",
  kn: "kannada kanarese",
  or: "oriya odia",
  mni: "meitei manipuri meetei",
  ks: "koshur कॉशुर",
  sd: "sindhi सिन्धी",
  sat: "santhali santali",
  brx: "bodo boro बड़ो",
  kok: "konkani",
};
export const voiceLanguages = new Set<LanguageCode>([
  "en",
  "hi",
  "bn",
  "kn",
  "ta",
]);
export const languageName = (code: string) =>
  languages.find((l) => l[0] === code)?.[1] || "English";
export const isLanguage = (code: unknown): code is LanguageCode =>
  languages.some((l) => l[0] === code);
export const languageDirection = (code: string) =>
  ["ur", "ks", "sd"].includes(code) ? "rtl" : "ltr";
