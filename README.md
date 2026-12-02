# CV / About Me

Single-page CV built with [Astro](https://astro.build), TypeScript, hand-written CSS and a WebGL2 shader background.

## Commands

| Command                | What it does                                       |
| ---------------------- | -------------------------------------------------- |
| `npm install`          | Install dependencies                               |
| `npm run dev`          | Dev server at http://localhost:4321 (hot reload)   |
| `npm run build`        | Type-check, then build static site to `dist/`      |
| `npm run preview`      | Serve the production build locally                 |
| `npm run format`       | Format all files with Prettier (rewrites in place) |
| `npm run format:check` | Report unformatted files without changing them     |

## Code formatting

Formatting is handled by [Prettier](https://prettier.io) with the Astro plugin. Settings live in
`.prettierrc.json` (double quotes, 100-char lines) and ignored paths in `.prettierignore`.

```sh
npm run format                          # format the whole project
npm run format:check                    # check only, e.g. before committing or in CI
npx prettier --write src/data/profile.ts  # format a single file
```

In VS Code or a JetBrains IDE, install or enable the Prettier integration and turn on "format on save";
it picks up `.prettierrc.json` automatically.

## Where to edit

- **Content** — `src/data/profile.ts` (name, title, summary, skills, contact links). Skill cards are generated from the `skills` array.
- **Photo** — put your image in `public/` and update `profile.photo.src`.
- **Colours / spacing / type** — `src/styles/tokens.css`.
- **Domain** — `site` in `astro.config.mjs` (used for canonical and Open Graph URLs).

## Background graphics

All canvas code lives in `src/scripts/background/`. The background is a stack of layers, each on its
own `<canvas>`, configured in the `LAYERS` array in `index.ts` (bottom layer first). By default the
halo rings are at the bottom (painting the page background) and the WebGL shader sits on top as a
transparent mist that drifts over them. Remove an entry to turn that layer off,
reorder entries to restack them, or set `blend` (a CSS `mix-blend-mode`, e.g. `"screen"`) on a layer.

- `halo.ts` — **Halo rings**. Canvas 2D port of the original jQuery `canvas_background_2`
  experiment: 60 broken, stepped rings rotating in opposite directions. Tweak via `HaloOptions`
  (`palette`: `site` / `blue` / `brown` / `red` / `grey`, `count`, `opacity`, `speed`, `center`,
  `maxRadius`, `background` — `null` for transparent when layered) in its `LAYERS` entry.
- `shaders/bg.frag` — **WebGL2 noise shader**. Uniforms available:
  `u_time`, `u_resolution`, `u_pointer` (0..1, smoothed), `u_scroll` (0..1), `u_dpr`.
- `webgl.ts` — WebGL2 full-screen-triangle renderer (compile/link, uniforms).
- `index.ts` — `LAYERS` config plus one render loop shared by every layer (in sync, same time /
  pointer / scroll): per-layer resizing and DPR, pause when hidden, reduced-motion still frame.
- `types.ts` — the `BackgroundRenderer` interface. Implement it (Canvas 2D, WebGL, WebGPU…) and add a
  `LAYERS` entry to use your own. Set `resolutionScale` below 1 to trade sharpness for GPU cost (the
  shader uses 0.5; the halo rings use 1 for crisp lines).

If a layer can't start (e.g. no WebGL2, or the shader fails to compile — error logged to the console),
just that layer is dropped and the rest keep running. If none start, the CSS gradient on `body` shows.
