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

All canvas code lives in `src/scripts/background/`:

- `shaders/bg.frag` — the fragment shader. Edit this for quick changes. Uniforms available:
  `u_time`, `u_resolution`, `u_pointer` (0..1, smoothed), `u_scroll` (0..1), `u_dpr`.
- `webgl.ts` — WebGL2 full-screen-triangle renderer (compile/link, uniforms).
- `index.ts` — render loop: resizing, DPR, pause when hidden, reduced-motion still frame, pointer/scroll.
  `RESOLUTION_SCALE` trades sharpness for GPU cost.
- `types.ts` — the `BackgroundRenderer` interface. Implement it (Canvas 2D, WebGL, WebGPU…) and return it
  from `createRenderer()` in `index.ts` to swap in your own renderer entirely.

If WebGL2 is unavailable or the shader fails to compile (error logged to the console), the canvas is removed
and the CSS gradient on `body` shows instead.
