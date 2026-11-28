import { useEffect } from "react";
import { cn } from "cn";

import { DOTS_PER_MM, TEAR_BAR_DOTS } from "@shared/protocol";
import { PrintFooter } from "@/components/sidebar/print-footer";
import { PrinterCard } from "@/components/sidebar/printer-card";
import { SettingsPanel } from "@/components/sidebar/settings-panel";
import type { Led } from "@/components/stage/printer-slot";
import { Stage } from "@/components/stage/stage";
import { useImageInput } from "@/hooks/use-image-input";
import { usePrintHead } from "@/hooks/use-print-head";
import { usePrintImage } from "@/hooks/use-print-image";
import { usePrinter } from "@/hooks/use-printer";
import { useTextPrint } from "@/hooks/use-text-print";
import { clearImage, firstImage, openImage, printBits } from "@/lib/actions";
import { useComposer } from "@/stores/composer";
import { useJob } from "@/stores/job";

// Vibrancy (macOS) and mica (Windows) need a transparent sidebar.
const translucent = window.dotto.platform === "darwin" || window.dotto.platform === "win32";

export const App = () => {
  const snapshot = usePrinter();
  const kind = useComposer((s) => s.kind);
  const setKind = useComposer((s) => s.setKind);
  const photo = usePrintImage();
  const textPrint = useTextPrint();
  const image = kind === "image" ? photo : textPrint.image;
  const printing = useJob((s) => s.printing);
  const fileName = useComposer((s) => s.source?.name ?? null);
  const loading = useComposer((s) => s.loading);
  const feedDots = useComposer((s) => Math.round(s.settings.feedMm * DOTS_PER_MM));
  const { dragging, pickerRef, openPicker } = useImageInput();

  const connection = snapshot?.connection ?? "disconnected";
  const job = snapshot?.job ?? null;
  const head = usePrintHead(job?.phase === "printing", (printing ?? image)?.rows ?? 0);
  const canPrint = image !== null && connection === "connected" && job === null;

  const led: Led =
    connection === "connected"
      ? job
        ? "busy"
        : "ready"
      : connection === "disconnected"
        ? "off"
        : "busy";

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const mod = window.dotto.platform === "darwin" ? event.metaKey : event.ctrlKey;
      // Only when no control has focus, so Backspace on a slider doesn't remove the image.
      const nothingFocused = document.activeElement === document.body;
      if (mod && event.key.toLowerCase() === "o") {
        event.preventDefault();
        openPicker();
      } else if (mod && event.key.toLowerCase() === "p") {
        event.preventDefault();
        if (canPrint) void printBits(image);
      } else if (
        (event.key === "Backspace" || event.key === "Delete") &&
        nothingFocused &&
        kind === "image" &&
        job === null
      ) {
        clearImage();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openPicker, canPrint, image, job, kind]);

  return (
    <div className="flex h-full">
      <aside className={cn("flex w-68 shrink-0 flex-col", !translucent && "bg-sidebar")}>
        <div className="h-12 shrink-0 drag" />
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pt-1 pb-5">
          {snapshot && <PrinterCard snapshot={snapshot} />}
          <SettingsPanel textSizeDots={textPrint.sizeDots} />
        </div>
        <PrintFooter
          rows={(printing ?? image)?.rows ?? null}
          emptyNote={kind === "image" ? "Add an image to print" : "Type something to print"}
          feedDots={TEAR_BAR_DOTS + feedDots}
          connected={connection === "connected"}
          job={job}
          head={head}
          onPrint={() => image && void printBits(image)}
        />
      </aside>

      <main className="flex min-w-0 flex-1 border-l border-hairline bg-background">
        <Stage
          kind={kind}
          image={image}
          printing={printing}
          textPrint={textPrint}
          fileName={fileName}
          loading={loading}
          dragging={dragging}
          feedDots={feedDots}
          head={head}
          led={led}
          busy={job !== null}
          onOpen={openPicker}
          onClear={clearImage}
          onKindChange={setKind}
        />
      </main>

      <input
        ref={pickerRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = firstImage(event.currentTarget.files);
          event.currentTarget.value = "";
          if (file) void openImage(file, file.name);
        }}
      />
    </div>
  );
};
