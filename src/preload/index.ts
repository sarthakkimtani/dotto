import { contextBridge } from "electron";

const api = {
  platform: process.platform,
};

export type DottoApi = typeof api;

contextBridge.exposeInMainWorld("dotto", api);
