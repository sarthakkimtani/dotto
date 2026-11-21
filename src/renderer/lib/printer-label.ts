/** `F2_Pro_0B8B_BLE` → `{ name: "F2 Pro", tag: "0B8B" }` */
export function printerLabel(raw: string): { name: string; tag?: string } {
  const parts = raw.split("_").filter((part) => part && part.toUpperCase() !== "BLE");
  const last = parts.at(-1);
  const tag = parts.length > 1 && last && /^[0-9a-f]{4}$/i.test(last) ? parts.pop() : undefined;
  return { name: parts.join(" "), tag };
}
