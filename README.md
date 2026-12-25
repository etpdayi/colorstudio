# ColorStudio

Realistic WebGL oil/acrylic paint mixing and color matching studio. Completely **zero-build** static HTML/CSS/JavaScript — runs directly in the browser or over `file://`.

## Features

- **Fluid WebGL Paint Engine:** Kubelka-Munk subtractive pigment mixing, exact Jacobian mass-conserving brush advection, 3D meniscus relief, and wet specular lighting.
- **Match & Free Mix Modes:** Standard and seasonal palettes, randomized shuffle palettes, and a custom **Pick Color** solver.
- **Daily Challenges:** 3 deterministic puzzles generated automatically every day (Easy, Medium, Hard) plus **Yesterday's Answers**.
- **3-Stage Toss Half:** Physical palette-knife slice and steel-scraper animation with instant GPU **Undo**.
- **Swatch Book:** Save, search, sort, filter, and organize custom palettes in `localStorage`.
- **English & Turkish:** Defaults to **English**; switch to **Türkçe** anytime in **Settings**. Includes Light & Night themes, right/left-handed knife modes, and procedural Web Audio SFX.

## Run Locally

No build step or server required:

- Open `index.html` directly in your browser.
- On Windows, double-click `oyna.bat`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1` – `9` | Add 1 drop of the corresponding pigment |
| `Z` | Undo last action |
| `Enter` | Submit mix / Next color |
| `Escape` | Close open modal or drawer |

## Live Links

- **GitHub:** https://github.com/etpdayi/colorstudio
- **Vercel:** https://colorstudio.vercel.app *(or assigned team alias)*
- **Render:** https://colorstudio.onrender.com
