import { join } from "node:path";
import { app, BrowserWindow, shell } from "electron";

const isMac = process.platform === "darwin";
const iconPath = join(__dirname, "../../resources/icon.png");

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 880,
    minHeight: 600,
    show: false,
    title: "Dotto",
    backgroundColor: "#0e0e10",
    ...(isMac
      ? { titleBarStyle: "hiddenInset", vibrancy: "sidebar", visualEffectState: "followWindow" }
      : {
          titleBarStyle: "hidden",
          titleBarOverlay: true,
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

  // Open external links in the default browser, never inside the app.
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

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (!isMac) app.quit();
});
