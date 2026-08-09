# RetroCRT

Recreates the look of Windows Terminal's `experimental.retroTerminalEffect`
(`samples/PixelShaders/Retro.hlsl`) inside VS Code — **phosphor glow** and
**scanlines** — and it works with **any color theme**, because the glow uses
each character's own color.

## How it maps to the original shader

| Retro.hlsl | RetroCRT |
| --- | --- |
| Gaussian blur added back at `0.3` intensity (phosphor glow) | Layered colorless `text-shadow` → glows in `currentColor`, theme-agnostic |
| `SquareWave` scanlines: alternate rows × `0.5` | Fixed `repeating-linear-gradient` overlay, ~`0.25` black on alternate rows |
| `scale` (DPI) scanline period | `crtRetro.scanlinePeriod` setting (px) |

## Use

- **Command Palette → `RetroCRT: Enable Effect`**, then reload the window.
- **`RetroCRT: Disable Effect`** removes it completely.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `crtRetro.scope` | `workbench` | `workbench` = whole window (editor, sidebar, terminal, status bar) · `editorOnly` = just the text editor |
| `crtRetro.glowRadius` | `3` | Glow radius in px (`0` = off) |
| `crtRetro.scanlineIntensity` | `0.25` | Darkness of scanline rows (`0` = off) |
| `crtRetro.scanlinePeriod` | `2` | Height of one scanline cycle in px — raise for wider, more visible lines |
| `crtRetro.flicker` | `false` | Subtle CRT brightness flicker (extra, not in the original shader) |

Changing a setting while enabled prompts you to re-apply.

## Things to know

- The VS Code extension API can't style the workbench chrome directly, so
  **Enable** appends a small marked block to VS Code's own workbench bundle
  (the same technique used by the popular Synthwave '84 theme extension). A
  pristine backup of the bundle is kept alongside it, and **Disable** removes
  the block cleanly.
- VS Code will show a one-time **"installation appears to be corrupt"** notice
  after patching — it's harmless; click the gear icon on the notification and
  choose **Don't Show Again**.
- On a **system-scope** VS Code install (under `Program Files`), enabling or
  disabling needs VS Code run as administrator once. **User-scope** installs
  (the default on most machines) need nothing special.
- A **VS Code update** replaces the bundle and removes the effect; RetroCRT
  detects this on startup and offers a one-click re-apply.
- The built-in terminal is drawn on a GPU canvas, so it gets scanlines but not
  the text glow. For glowing terminal text, set
  `"terminal.integrated.gpuAcceleration": "off"` (renders the terminal as DOM).
- If a setting change or reload doesn't seem to take effect, fully close all
  VS Code windows and reopen — a window reload isn't always enough after the
  bundle is repatched.

## Tip: complete the Windows Terminal look

Pair with a green- or amber-on-black theme and a raster-style font for the
full `experimental.retroTerminalEffect` + `Vintage` scheme experience.

## Privacy

RetroCRT makes no network calls and collects no telemetry. It only reads its
own settings and edits the local VS Code workbench file on your machine.
