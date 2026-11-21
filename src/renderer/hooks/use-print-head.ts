import { useEffect, useState } from "react";

import { DOTS_PER_MM, PRINT_SPEED_MM_PER_S } from "@shared/protocol";

// The printer only reports when it's done, so progress is timed from its measured speed.
export function usePrintHead(printing: boolean, rows: number): number | null {
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!printing) {
      setProgress(null);
      return;
    }
    const start = performance.now();
    const duration = (rows / DOTS_PER_MM / PRINT_SPEED_MM_PER_S) * 1000;
    let frame = requestAnimationFrame(function tick(now) {
      setProgress(Math.min(0.97, (now - start) / duration));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [printing, rows]);

  return progress;
}
