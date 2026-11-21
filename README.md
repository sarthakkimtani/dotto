# Dotto

Desktop app for the SEZNIK F2 Pro thermal printer (576-dot head, BLE). macOS and Windows.

## Requirements

- Node 26 (`nvm use` reads `.nvmrc`)
- pnpm 12 (pinned in `package.json` → `packageManager`)
- macOS builds need Xcode 26+ (the app icon is an Icon Composer `.icon`, compiled with `actool`)

## Scripts

| Script                            | What it does                                                         |
| --------------------------------- | -------------------------------------------------------------------- |
| `pnpm dev`                        | Run the app with hot reload                                          |
| `pnpm build`                      | Bundle main, preload and renderer into `out/`                        |
| `pnpm type-check`                 | Type-check main/preload and renderer projects                        |
| `pnpm lint` / `pnpm lint:fix`     | Biome lint + format check / apply fixes (incl. Tailwind class order) |
| `pnpm test`                       | Vitest unit tests (protocol encoder, dithering)                      |
| `pnpm printer:smoke`              | Dev-only hardware check: prints a test pattern on a nearby printer   |
| `pnpm dist:mac` / `pnpm dist:win` | Package a `.dmg` / NSIS installer into `dist/`                       |

## Layout

- `src/main` — Electron main process; owns Bluetooth (`@stoprocent/noble`) and print jobs
- `src/preload` — the typed `window.dotto` bridge
- `src/renderer` — React UI (shadcn components in `components/ui`, theme in `styles/globals.css`)
- `src/shared` — printer protocol, shared by main and tests
- `build/` — packaging resources (icons, entitlements); `resources/` — files shipped with the app
