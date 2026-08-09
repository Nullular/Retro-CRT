# CRT Retro Effect for VS Code

Recreates the look of Windows Terminal's `experimental.retroTerminalEffect`
(`samples/PixelShaders/Retro.hlsl`) inside VS Code — **phosphor glow** and
**scanlines** — and it works with **any color theme**, because the glow uses
each character's own color.

## How it maps to the original shader

| Retro.hlsl | This extension |
| --- | --- |
| Gaussian blur added back at `0.3` intensity (phosphor glow) | Layered colorless `text-shadow` → glows in `currentColor`, theme-agnostic |
| `SquareWave` scanlines: alternate rows × `0.5` | Fixed `repeating-linear-gradient` overlay, ~`0.25` black on alternate rows |
| `scale` (DPI) scanline period | `crtRetro.scanlinePeriod` setting (px) |

## Install

1. `npm install -g @vscode/vsce` (once)
2. In this folder: `vsce package`
3. In VS Code: **Extensions → … → Install from VSIX** and pick the generated `.vsix`

Or for a quick test without packaging: open this folder in VS Code and press **F5**
(Run Extension).

## Use

- **Command Palette → `CRT Retro: Enable Effect`**, then reload the window.
- **`CRT Retro: Disable Effect`** removes it completely.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `crtRetro.scope` | `workbench` | `workbench` = whole window (editor, sidebar, terminal, status bar) · `editorOnly` = just the text editor |
| `crtRetro.glowRadius` | `3` | Glow radius in px (`0` = off) |
| `crtRetro.scanlineIntensity` | `0.25` | Darkness of scanline rows (`0` = off) |
| `crtRetro.scanlinePeriod` | `2` | Height of one scanline cycle in px |
| `crtRetro.flicker` | `false` | Subtle CRT brightness flicker (extra, not in the original shader) |

Changing a setting while enabled prompts you to re-apply.

## Things to know (same caveats as Synthwave '84)

- The VS Code API can't style the workbench, so Enable appends a small marked
  block to VS Code's workbench bundle (a pristine backup is kept alongside it).
- VS Code will show a one-time **"installation appears to be corrupt"** notice —
  it's harmless; click the gear and choose **Don't Show Again**.
- On a **system-scope** VS Code install (in `Program Files`), enabling/disabling
  needs VS Code run as administrator once. **User-scope** installs (the default)
  need nothing special.
- A **VS Code update** replaces the bundle and removes the effect; the extension
  detects this on startup and offers one-click re-apply.
- The built-in terminal is drawn on a GPU canvas, so it gets scanlines but not
  the text glow. For glowing terminal text set
  `"terminal.integrated.gpuAcceleration": "off"` (renders the terminal as DOM).

## Tip: complete the Windows Terminal look

Pair with a green- or amber-on-black theme and a raster-style font for the full
`experimental.retroTerminalEffect` + `Vintage` scheme experience.
