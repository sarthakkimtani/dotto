import type { Noble } from "@stoprocent/noble";

let noble: Promise<Noble> | null = null;

// noble starts Bluetooth (and the macOS permission prompt) on import, so load it on first use.
export function loadNoble(): Promise<Noble> {
  noble ??= import("@stoprocent/noble").then((module) => module.default);
  return noble;
}

// noble reports 16-bit UUIDs in short form (`ff01`); the protocol uses the full base form.
export function shortUuid(uuid: string): string {
  const hex = uuid.toLowerCase().replace(/-/g, "");
  const match = /^0000([0-9a-f]{4})00001000800000805f9b34fb$/.exec(hex);
  return match ? match[1] : hex;
}
