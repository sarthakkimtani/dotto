import type { PrinterErrorCode } from "@shared/printer";

export class PrinterError extends Error {
  readonly code: PrinterErrorCode;

  constructor(code: PrinterErrorCode, message: string) {
    super(message);
    this.name = "PrinterError";
    this.code = code;
  }
}

export function toPrinterError(error: Error, fallback: PrinterErrorCode): PrinterError {
  return error instanceof PrinterError ? error : new PrinterError(fallback, error.message);
}
