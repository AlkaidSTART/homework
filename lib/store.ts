import { promises as fs } from "node:fs";
import path from "node:path";
import type { WorkspaceDatabase } from "./types";
import { createSeedDatabase } from "./workspace-seed";

export {
  ASSESSMENT_QUESTIONS,
  DIAGNOSIS_QUICK_CHECK,
  classifyMastery,
  computeOverallMastery,
  createSeedDatabase,
  formatNowTime,
} from "./workspace-seed";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "zhixueban-db.json");

// Legacy server-side JSON fallback (primary storage is now browser IndexedDB via lib/indexeddb.ts).
let memoryFallback: WorkspaceDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export async function readDb(): Promise<WorkspaceDatabase> {
  if (memoryFallback) {
    return structuredClone(memoryFallback);
  }
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as WorkspaceDatabase;
    if (Array.isArray(parsed.notifications)) {
      parsed.notifications = parsed.notifications.filter(
        (n) => (n.targetView as string) !== "plan",
      );
    }
    memoryFallback = parsed;
    return structuredClone(parsed);
  } catch {
    const seed = createSeedDatabase();
    memoryFallback = seed;
    await persistDb(seed);
    return structuredClone(seed);
  }
}

async function persistDb(db: WorkspaceDatabase): Promise<void> {
  memoryFallback = structuredClone(db);
  writeQueue = writeQueue.then(async () => {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = `${DB_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
      await fs.rename(tmp, DB_FILE);
    } catch {
      // Fallback gracefully to in-memory if filesystem is read-only
    }
  });
  await writeQueue;
}

export async function mutateDb<T>(
  mutator: (db: WorkspaceDatabase) => T | Promise<T>,
): Promise<{ db: WorkspaceDatabase; result: T }> {
  const db = await readDb();
  const result = await mutator(db);
  await persistDb(db);
  return { db, result };
}

export async function resetDb(): Promise<WorkspaceDatabase> {
  const seed = createSeedDatabase();
  await persistDb(seed);
  return structuredClone(seed);
}
