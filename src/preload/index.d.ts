import type { DottoApi } from "./index";

declare global {
  interface Window {
    dotto: DottoApi;
  }
}
