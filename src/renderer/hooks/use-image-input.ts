import { type RefObject, useEffect, useRef, useState } from "react";

import { firstImage, openImage } from "@/lib/actions";

interface ImageInput {
  dragging: boolean;
  pickerRef: RefObject<HTMLInputElement | null>;
  openPicker: () => void;
}

export function useImageInput(): ImageInput {
  const [dragging, setDragging] = useState(false);
  const pickerRef = useRef<HTMLInputElement>(null);
  const depth = useRef(0);

  useEffect(() => {
    function hasFiles(event: DragEvent): boolean {
      return event.dataTransfer?.types.includes("Files") ?? false;
    }

    function onDragEnter(event: DragEvent): void {
      if (!hasFiles(event)) return;
      depth.current++;
      setDragging(true);
    }
    function onDragLeave(event: DragEvent): void {
      if (!hasFiles(event)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    }
    // Without preventDefault, Electron navigates the window to the dropped file.
    function onDragOver(event: DragEvent): void {
      event.preventDefault();
    }
    function onDrop(event: DragEvent): void {
      event.preventDefault();
      depth.current = 0;
      setDragging(false);
      const file = firstImage(event.dataTransfer?.files);
      if (file) void openImage(file, file.name);
    }
    function onPaste(event: ClipboardEvent): void {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      const file = firstImage(event.clipboardData?.files);
      if (!file) return;
      event.preventDefault();
      void openImage(file, file.name === "image.png" ? "Pasted image" : file.name);
    }

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
    };
  }, []);

  return { dragging, pickerRef, openPicker: () => pickerRef.current?.click() };
}
