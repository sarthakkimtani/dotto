import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { app, BrowserWindow, nativeTheme, shell } from "electron";

import { HistoryStore } from "./history/history-store";
import { registerHistoryIpc } from "./history/ipc";
import { registerPrinterIpc } from "./printer/ipc";
import { readLastPrinter, saveLastPrinter } from "./printer/last-printer";
import { PrinterService } from "./printer/printer-service";
import { runPrinterSmokeTest } from "./printer/smoke";

const isMac = process.platform === "darwin";
const iconPath = join(__dirname, "../../resources/icon.png");

/** Matches the stage behind the Windows caption buttons (`--desk`, `--foreground`). */
function titleBarOverlay(): Electron.TitleBarOverlayOptions {
  const dark = nativeTheme.shouldUseDarkColors;
  return {
    color: dark ? "#0b0b0d" : "#f2f2f4",
    symbolColor: dark ? "#f1f1f3" : "#161618",
    height: 48,
  };
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 880,
    minHeight: 600,
    show: false,
    title: "Dotto",
    // Transparent so the sidebar's vibrancy (macOS) or mica (Windows) shows through.
    backgroundColor: "#00000000",
    ...(isMac
      ? { titleBarStyle: "hiddenInset", vibrancy: "sidebar", visualEffectState: "followWindow" }
      : {
          titleBarStyle: "hidden",
          titleBarOverlay: titleBarOverlay(),
          backgroundMaterial: "mica",
          icon: iconPath,
        }),
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: true,
      contextIsolation: true,
    },
  });

  window.once("ready-to-show", () => window.show());

  if (!isMac) {
    function updateOverlay(): void {
      window.setTitleBarOverlay(titleBarOverlay());
    }
    nativeTheme.on("updated", updateOverlay);
    window.once("closed", () => nativeTheme.off("updated", updateOverlay));
  }

  // A file dropped outside the drop handler would otherwise replace the app.
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void window.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

const smokeTest = !app.isPackaged && process.env.DOTTO_PRINTER_SMOKE === "1";

if (process.platform === "win32") app.setAppUserModelId("com.app.dotto");

app.whenReady().then(async () => {
  if (smokeTest) {
    try {
      await runPrinterSmokeTest();
    } catch (error) {
      console.error("[printer:smoke] failed:", error);
      process.exitCode = 1;
    }
    app.quit();
    return;
  }

  const printer = new PrinterService();
  registerPrinterIpc(printer);
  registerHistoryIpc(new HistoryStore(join(app.getPath("userData"), "history")));
  let disposed = false;
  app.on("before-quit", (event) => {
    if (disposed) return;
    event.preventDefault();
    void Promise.race([printer.dispose(), sleep(2000)]).finally(() => {
      disposed = true;
      app.quit();
    });
  });

  let savedId: string | null = null;
  printer.on("change", ({ connection, printer: connected }) => {
    if (connection !== "connected" || !connected || connected.id === savedId) return;
    savedId = connected.id;
    void saveLastPrinter(connected.id).catch(() => {});
  });

  createWindow();

  // Only when a printer was used before, so first launch never triggers the Bluetooth prompt.
  savedId = await readLastPrinter();
  if (savedId) void printer.autoConnect(savedId);
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (!isMac) app.quit();
});
