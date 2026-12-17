import { openDB, type DBSchema } from "idb";
export type CoverageCard = {
  id: string;
  type: string;
  name: string;
  scheme: string;
  member: string;
  file?: File;
};
interface Wallet extends DBSchema {
  cards: { key: string; value: CoverageCard };
}
function db() {
  return openDB<Wallet>("setu-samples", 1, {
    upgrade(database) {
      database.createObjectStore("cards", { keyPath: "id" });
    },
  });
}
export const sampleCard: CoverageCard = {
  id: "sample",
  type: "Government health card",
  name: "Sample Patient",
  scheme: "Swasthya Sathi",
  member: "SAMPLE-0000",
};
export async function getCards() {
  const database = await db();
  try {
    return await database.getAll("cards");
  } finally {
    database.close();
  }
}
export async function saveCard(data: CoverageCard) {
  const database = await db();
  try {
    await database.put("cards", data);
  } finally {
    database.close();
  }
}
export async function deleteCard(id: string) {
  const database = await db();
  try {
    await database.delete("cards", id);
  } finally {
    database.close();
  }
}
