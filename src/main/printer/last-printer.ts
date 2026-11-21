import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";

function file(): string {
  return join(app.getPath("userData"), "printer.json");
}

export async function readLastPrinter(): Promise<string | null> {
  try {
    const saved: { id?: string } = JSON.parse(await readFile(file(), "utf8"));
    return typeof saved.id === "string" ? saved.id : null;
  } catch {
    return null;
  }
}

export async function saveLastPrinter(id: string): Promise<void> {
  await writeFile(file(), JSON.stringify({ id }));
}
