import { contextBridge } from "electron";

// The printer API is exposed here in phase 2.
const api = {
  platform: process.platform,
};

export type DottoApi = typeof api;

contextBridge.exposeInMainWorld("dotto", api);
