# Dotto

A desktop app for the **SEZNIK F2 Pro** pocket thermal printer, for macOS and Windows.

Drop in a photo or type a note, see exactly how it will come out on the 58 mm paper roll, and print over Bluetooth. No account, no phone app, nothing leaves your computer.

> Dotto is an independent project. It isn't made by, or affiliated with, SEZNIK.

## Features

- **Images.** Open or drop any picture. Three dithering styles: **Photo** for shading, **Text** for crisp logos and line art, **Bold** for faint drawings. Brightness can be adjusted too.
- **Text.** Type straight onto the paper in five bundled fonts (Sans, Serif, Mono, Grotesk, Hand), with size, bold, alignment, and an option to fit the longest line to the paper width.
- **Exact preview.** The preview is the 1-bit image that gets printed, dot for dot, and its length is shown before you print.
- **History.** Your last 100 prints stay on your computer. Print any of them again, or reopen a text print to edit it.
- **Printer controls.** Darkness and how much blank paper to leave after the print. The printer menu also has a test page. Dotto reconnects to your last printer when it starts.

Shortcuts: <kbd>⌘O</kbd> / <kbd>Ctrl O</kbd> opens an image and <kbd>⌘P</kbd> / <kbd>Ctrl P</kbd> prints. With nothing selected, <kbd>Delete</kbd> removes the image.

## Install

Download an installer from the [Releases page](https://github.com/sarthakkimtani/dotto/releases), or [build your own](#packaging).

| System               | File                            |
| -------------------- | ------------------------------- |
| macOS, Apple Silicon | `Dotto-<version>-arm64.dmg`     |
| macOS, Intel         | `Dotto-<version>-x64.dmg`       |
| Windows 10 or later  | `Dotto-Setup-<version>-x64.exe` |

The builds aren't signed with a paid certificate, so the system warns you the first time you open the app:

- **macOS:** Opening Dotto is blocked the first time. Go to **System Settings → Privacy & Security**, click **Open Anyway**, and allow Bluetooth when asked.
- **Windows:** On the "Windows protected your PC" screen, choose **More info → Run anyway**. The x64 build also runs on Windows on ARM.

Turn the printer on. It shows up under **Nearby** in the sidebar, and you click it to connect.

## Development

You need:

- Node 26 (`nvm use` reads `.nvmrc`)
- pnpm 12 (the version is pinned in `package.json` under `packageManager`)
- macOS 26 or later with Xcode 26 or later to package for macOS, because the app icon is an Icon Composer `.icon` file

```sh
pnpm install
pnpm dev
```

| Script                            | What it does                                              |
| --------------------------------- | --------------------------------------------------------- |
| `pnpm dev`                        | Run the app with hot reload                               |
| `pnpm build`                      | Bundle main, preload and renderer into `out/`             |
| `pnpm type-check`                 | Type-check the main/preload and renderer projects         |
| `pnpm lint` / `pnpm lint:fix`     | Biome lint and format check, or apply the fixes           |
| `pnpm test`                       | Vitest unit tests                                         |
| `pnpm printer:smoke`              | Hardware check: prints a test pattern on a nearby printer |
| `pnpm dist:mac` / `pnpm dist:win` | Package `.dmg` files or an NSIS installer into `dist/`    |

### Packaging

`pnpm dist:mac` builds DMGs for Apple Silicon and Intel. `pnpm dist:win` builds an x64 Windows installer, and it works from macOS too. Both are signed ad-hoc only, so packaging never needs a certificate or the keychain. There's no Windows ARM build because noble ships no `win32-arm64` binary.

## How it works

- **Bluetooth runs in the main process,** through [`@stoprocent/noble`](https://github.com/stoprocent/noble): CoreBluetooth on macOS and WinRT on Windows. The renderer controls the printer only through a small typed bridge, `window.dotto`.
- **The printer protocol is in `src/shared/protocol.ts`.** It's written from observing the printer, not from official documentation. A print job is the 576-dot-wide, 1-bit image compressed with zlib. The printer hands out credits, and Dotto sends one packet per credit so the printer's buffer never overflows. The protocol tests are the reference for the byte format.
- **Images are dithered in the renderer,** so the preview and the print come from the same bits.
- **History is stored in the app's data folder:** an index file plus one compressed image per print.

```
src/main       Electron main process: Bluetooth, print jobs, history storage
src/preload    The typed window.dotto bridge
src/renderer   React UI (shadcn components in components/ui, theme in styles/globals.css)
src/shared     Printer protocol and types shared by main, renderer and tests
build/         Packaging resources (icons, entitlements)
resources/     Files shipped with the app
```

## Contributing

Issues and pull requests are welcome. Before you open a pull request, run `pnpm lint`, `pnpm type-check` and `pnpm test`. If you have a different model of thermal printer and it works or nearly works, an issue saying so helps a lot. So far Dotto has only been tested on the F2 Pro.

## License

[MIT](LICENSE). The bundled fonts (Inter, Newsreader, JetBrains Mono, Bricolage Grotesque and Caveat) are under the SIL Open Font License.
