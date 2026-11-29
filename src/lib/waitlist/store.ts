import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Locale } from "@/i18n/routing";
import type { WaitlistRole } from "./validate";

export type WaitlistEntry = {
  email: string;
  role: WaitlistRole | null;
  locale: Locale;
  createdAt: string;
};

export type WaitlistAddResult = "created" | "duplicate";

/**
 * Austauschbarer Speicher. Ein späterer Adapter (Datenbank, Dienst)
 * implementiert dieselbe Methode und wird in getWaitlistStore verdrahtet.
 */
export interface WaitlistStore {
  add(entry: WaitlistEntry): Promise<WaitlistAddResult>;
}

export function createMemoryStore(): WaitlistStore {
  const entries = new Map<string, WaitlistEntry>();
  return {
    async add(entry) {
      const email = entry.email.toLowerCase();
      if (entries.has(email)) return "duplicate";
      entries.set(email, { ...entry, email });
      return "created";
    },
  };
}

async function readEntries(filePath: string): Promise<WaitlistEntry[]> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      throw new Error("Waitlist file is not a list.");
    }
    return parsed as WaitlistEntry[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export function createFileStore(filePath: string): WaitlistStore {
  let queue = Promise.resolve();

  return {
    add(entry) {
      const run = queue.then(async () => {
        await mkdir(path.dirname(filePath), { recursive: true });
        const entries = await readEntries(filePath);
        const email = entry.email.toLowerCase();
        if (entries.some((item) => item.email === email)) return "duplicate" as const;
        entries.push({ ...entry, email });
        const temporary = `${filePath}.${process.pid}.tmp`;
        await writeFile(temporary, `${JSON.stringify(entries, null, 2)}\n`, "utf8");
        await rename(temporary, filePath);
        return "created" as const;
      });
      queue = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
}

let memoryStore: WaitlistStore | undefined;
let fileStore: WaitlistStore | undefined;

export function getWaitlistStore(): WaitlistStore {
  const driver = process.env.WAITLIST_STORE ?? "file";
  if (driver === "memory") {
    memoryStore ??= createMemoryStore();
    return memoryStore;
  }
  if (driver === "file") {
    const relative = process.env.WAITLIST_FILE_PATH ?? ".data/waitlist.json";
    fileStore ??= createFileStore(path.resolve(process.cwd(), relative));
    return fileStore;
  }
  throw new Error(`Unknown WAITLIST_STORE "${driver}". Expected "file" or "memory".`);
}
