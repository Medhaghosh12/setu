import { defaults, type RequestData, type Search } from "./demo";

const draftKey = "setu.draft.v1",
  activeKey = "setu.search.v1";
function read<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export const loadDraft = () => read<RequestData>(draftKey, defaults);
export const saveDraft = (data: RequestData) => write(draftKey, data);
export const loadSearch = () => read<Search | null>(activeKey, null);
export const saveSearch = (data: Search) => write(activeKey, data);
export const storageError =
  "This browser blocked session storage. Allow site data and try again.";
