/**
 * Background layers bootstrap and shared render loop.
 *
 * Each entry in `LAYERS` gets its own <canvas>, stacked bottom → top. A single
 * requestAnimationFrame loop drives every layer, so they stay in sync and share time,
 * pointer and scroll. The loop also handles everything a renderer shouldn't care about:
 *   - DPR-aware resizing (per layer, honouring each renderer's `resolutionScale`)
 *   - pausing when the tab is hidden
 *   - honouring prefers-reduced-motion (renders a single still frame)
 *   - graceful fallback: a layer that can't start is dropped; if none start, the CSS
 *     gradient on <body> stays visible
 *
 * To change the background: edit `LAYERS` below, tweak `shaders/bg.frag` or `halo.ts`, or
 * write a new renderer that satisfies `BackgroundRenderer` (see types.ts) and add a layer.
 */
import type { BackgroundRenderer, FrameState } from "./types";
import { createShaderRenderer } from "./webgl";
import { createHaloRenderer } from "./halo";
import vertexSource from "./shaders/bg.vert?raw";
import fragmentSource from "./shaders/bg.frag?raw";

interface LayerConfig {
  /** Used as the canvas's data-layer attribute (handy in dev tools). */
  name: string;
  /** Build the renderer for this layer's canvas, or return null if unsupported. */
  create: (canvas: HTMLCanvasElement) => BackgroundRenderer | null;
  /** Optional CSS mix-blend-mode for how this layer combines with the layers below it. */
  blend?: string;
}

/**
 * Background layers, bottom first. Remove an entry to turn that effect off.
 * A canvas can only hold one context type, which is why each layer has its own canvas.
 */
const LAYERS: LayerConfig[] = [
  {
    name: "halo",
    // Bottom layer, so it paints the solid page background itself (default `background`).
    // Options (palette, count, speed, opacity…) — see `HaloOptions` in halo.ts.
    create: (canvas) => createHaloRenderer(canvas),
  },
  {
    name: "shader",
    // Top layer: outputs transparent mist (premultiplied alpha) that drifts over the rings.
    create: (canvas) => createShaderRenderer(canvas, vertexSource, fragmentSource),
  },
];

const MAX_DPR = 2;

interface Layer {
  canvas: HTMLCanvasElement;
  renderer: BackgroundRenderer;
  /** Per-layer frame state: shared time/pointer/scroll plus this canvas's own size/DPR. */
  state: FrameState;
}

export function init(root: HTMLElement): () => void {
  // Values shared by every layer.
  const shared = {
    time: 0,
    delta: 0,
    pointer: { x: 0.5, y: 0.5 },
    scroll: 0,
  };

  const layers: Layer[] = [];
  for (const config of LAYERS) {
    const canvas = document.createElement("canvas");
    canvas.dataset.layer = config.name;
    if (config.blend) canvas.style.mixBlendMode = config.blend;
    root.append(canvas);

    const renderer = config.create(canvas);
    if (!renderer) {
      // This layer can't run here (e.g. no WebGL2): drop it, keep the others.
      canvas.remove();
      continue;
    }
    layers.push({
      canvas,
      renderer,
      // `pointer` is the same object as shared.pointer, so updates reach every layer.
      state: { ...shared, width: 0, height: 0, dpr: 1 },
    });
  }

  if (layers.length === 0) {
    // Nothing could start: leave the CSS gradient background visible.
    return () => {};
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let rafId = 0;
  let running = false;
  let lastNow = 0;

  const drawLayer = (layer: Layer) => {
    layer.state.time = shared.time;
    layer.state.delta = shared.delta;
    layer.state.scroll = shared.scroll;
    layer.renderer.render(layer.state);
    layer.canvas.classList.add("is-ready");
  };

  const drawAll = () => layers.forEach(drawLayer);

  const tick = (now: number) => {
    const seconds = now / 1000;
    shared.delta = lastNow ? Math.min(seconds - lastNow, 0.1) : 0;
    shared.time += shared.delta;
    lastNow = seconds;
    drawAll();
    rafId = requestAnimationFrame(tick);
  };

  const start = () => {
    if (running || reducedMotion.matches || document.hidden) return;
    running = true;
    lastNow = 0;
    rafId = requestAnimationFrame(tick);
  };

  const stop = () => {
    running = false;
    cancelAnimationFrame(rafId);
  };

  const resizeLayer = (layer: Layer) => {
    const { canvas, renderer, state } = layer;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * (renderer.resolutionScale ?? 1);
    const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (width === state.width && height === state.height) return;
    canvas.width = width;
    canvas.height = height;
    state.width = width;
    state.height = height;
    state.dpr = dpr;
    renderer.resize(width, height, dpr);
    // Resizing clears a canvas, so redraw now if the loop isn't running.
    if (!running) drawLayer(layer);
  };

  const resizeAll = () => layers.forEach(resizeLayer);

  const onPointer = (e: PointerEvent) => {
    shared.pointer.x = e.clientX / window.innerWidth;
    shared.pointer.y = 1 - e.clientY / window.innerHeight;
  };

  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    shared.scroll = max > 0 ? window.scrollY / max : 0;
    if (!running) drawAll();
  };

  const onVisibility = () => (document.hidden ? stop() : start());

  const onMotionChange = () => {
    if (reducedMotion.matches) {
      stop();
      drawAll();
    } else {
      start();
    }
  };

  // Every layer fills the same box, so observing the container is enough.
  const resizeObserver = new ResizeObserver(resizeAll);
  resizeObserver.observe(root);

  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  reducedMotion.addEventListener("change", onMotionChange);

  if (reducedMotion.matches) {
    // A fixed time gives a nicer still image than t = 0.
    shared.time = 12;
  }
  resizeAll();
  onScroll();
  if (reducedMotion.matches) {
    drawAll();
  } else {
    start();
  }

  return () => {
    stop();
    resizeObserver.disconnect();
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    reducedMotion.removeEventListener("change", onMotionChange);
    for (const layer of layers) {
      layer.renderer.dispose();
      layer.canvas.remove();
    }
  };
}
