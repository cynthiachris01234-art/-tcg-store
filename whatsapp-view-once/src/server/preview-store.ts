import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { emptyDatabase } from "@/lib/engine";
import type { Database } from "@/lib/types";

const filePath = path.join(process.cwd(), "data", "preview-store.json");

let queue: Promise<unknown> = Promise.resolve();

function isDatabase(value: unknown): value is Database {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<Database>;
  return Array.isArray(record.profiles) && Array.isArray(record.contacts) && Array.isArray(record.campaigns);
}

async function readDatabase(): Promise<Database> {
  try {
    const text = await readFile(filePath, "utf8");
    const parsed: unknown = JSON.parse(text);
    return isDatabase(parsed) ? parsed : emptyDatabase();
  } catch {
    return emptyDatabase();
  }
}

async function writeDatabase(db: Database): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(db));
}

export function withPreviewDatabase<T>(
  fn: (db: Database) => Promise<{ db: Database; write: boolean; result: T }> | { db: Database; write: boolean; result: T },
): Promise<T> {
  const run = queue.then(async () => {
    const db = await readDatabase();
    const out = await fn(db);
    if (out.write) await writeDatabase(out.db);
    return out.result;
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
