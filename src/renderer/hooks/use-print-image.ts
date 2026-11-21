import { useEffect, useState } from "react";

import { type BitImage, processImage } from "@/lib/dither";
import { useComposer } from "@/stores/composer";

// Recomputed at most once per frame while a slider moves.
export function usePrintImage(): BitImage | null {
  const gray = useComposer((s) => s.source?.gray);
  const mode = useComposer((s) => s.settings.mode);
  const brightness = useComposer((s) => s.settings.brightness);
  const [image, setImage] = useState<BitImage | null>(null);

  useEffect(() => {
    if (!gray) {
      setImage(null);
      return;
    }
    const frame = requestAnimationFrame(() => {
      setImage(processImage(gray, { mode, gamma: 2 ** (brightness / 100) }));
    });
    return () => cancelAnimationFrame(frame);
  }, [gray, mode, brightness]);

  return image;
}
