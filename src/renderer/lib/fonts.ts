import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "@fontsource-variable/caveat/wght.css";

export type FontId = "sans" | "serif" | "mono" | "grotesk" | "hand";

export interface PrintFont {
  id: FontId;
  label: string;
  family: string;
}

export const FONTS: readonly PrintFont[] = [
  { id: "sans", label: "Sans", family: "Inter Variable" },
  { id: "serif", label: "Serif", family: "Newsreader Variable" },
  { id: "mono", label: "Mono", family: "JetBrains Mono Variable" },
  { id: "grotesk", label: "Grotesk", family: "Bricolage Grotesque Variable" },
  { id: "hand", label: "Hand", family: "Caveat Variable" },
];

export function fontFamily(id: FontId): string {
  return (FONTS.find((font) => font.id === id) ?? FONTS[0]).family;
}
