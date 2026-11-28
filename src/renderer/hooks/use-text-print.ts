import { useEffect, useState } from "react";

import { composeText, fontString, ptToDots, type TextPrint } from "@/lib/text";
import { useComposer } from "@/stores/composer";

export function useTextPrint(): TextPrint {
  const text = useComposer((s) => s.text);
  const settings = useComposer((s) => s.textSettings);
  const [print, setPrint] = useState<TextPrint | null>(null);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    void document.fonts
      .load(fontString(settings, ptToDots(settings.sizePt)), text || "Aa")
      .then(() => {
        if (cancelled) return;
        frame = requestAnimationFrame(() => setPrint(composeText(text, settings)));
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [text, settings]);

  return print ?? composeText("", settings);
}
