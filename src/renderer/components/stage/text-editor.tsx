import { useEffect, useRef } from "react";

import { HEAD_WIDTH } from "@shared/protocol";
import type { TextPrint } from "@/lib/text";
import { useComposer } from "@/stores/composer";

import { Preview, SCALE } from "./preview";

const MIN_HEIGHT = 140;

interface TextEditorProps {
  print: TextPrint;
  head: number | null;
  busy: boolean;
}

// The textarea's own text is invisible: what shows through is the 1-bit render that prints.
export const TextEditor = ({ print, head, busy }: TextEditorProps) => {
  const text = useComposer((s) => s.text);
  const setText = useComposer((s) => s.setText);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      className="relative"
      style={{ width: HEAD_WIDTH * SCALE, height: text ? print.height * SCALE : MIN_HEIGHT }}
    >
      {print.image && <Preview image={print.image} head={head} />}
      <textarea
        ref={ref}
        value={text}
        onChange={(event) => setText(event.currentTarget.value.replaceAll("\t", "    "))}
        onBlur={() => setText(text.trimEnd())}
        readOnly={busy}
        spellCheck={false}
        placeholder="Start typing…"
        aria-label="Text to print"
        className="absolute top-0 left-0 origin-top-left resize-none overflow-hidden border-0 bg-transparent p-0 text-transparent caret-primary outline-none selection:bg-primary/20 placeholder:text-ink/30"
        style={{
          ...print.css,
          height: text ? print.height : MIN_HEIGHT / SCALE,
          transform: `scale(${SCALE})`,
        }}
      />
    </div>
  );
};
