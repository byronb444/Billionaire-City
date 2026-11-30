import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const dataDir = path.resolve("data");
const dataFile = path.join(dataDir, "game-state.json");

export function emptyState() {
  return { players: [], businesses: [], acceptedLoads: [], tireJobs: [], products: [], activity: [], friendRequests: [], friendships: [], businessInvites: [] };
}

export async function loadState() {
  await mkdir(dataDir, { recursive: true });
  try {
    return JSON.parse(await readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const state = emptyState();
    await saveState(state);
    return state;
  }
}

export async function saveState(state) {
  await mkdir(dataDir, { recursive: true });
  const tempFile = `${dataFile}.tmp`;
  await writeFile(tempFile, JSON.stringify(state, null, 2));
  await writeFile(dataFile, await readFile(tempFile));
}
