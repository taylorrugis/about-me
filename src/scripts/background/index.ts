/**
 * Background canvas bootstrap and render loop.
 *
 * Handles everything a renderer shouldn't have to care about:
 *   - picking a renderer (with graceful fallback to the CSS background)
 *   - DPR-aware resizing
 *   - pausing when the tab is hidden or the canvas is off-screen
 *   - honouring prefers-reduced-motion (renders a single still frame)
 *   - pointer + scroll tracking
 *
 * To use your own graphics: edit `shaders/bg.frag`, or write a new renderer that
 * satisfies `BackgroundRenderer` (see types.ts) and add it to `createRenderer()`.
 */
import type { BackgroundRenderer, FrameState } from "./types";
import { createShaderRenderer } from "./webgl";
import vertexSource from "./shaders/bg.vert?raw";
import fragmentSource from "./shaders/bg.frag?raw";

const MAX_DPR = 2;
/** Render at a fraction of native resolution — noise backgrounds don't need full res. */
const RESOLUTION_SCALE = 0.5;

function createRenderer(canvas: HTMLCanvasElement): BackgroundRenderer | null {
  // Try renderers in order of preference. Add your own here.
  return createShaderRenderer(canvas, vertexSource, fragmentSource);
}

export function init(canvas: HTMLCanvasElement): () => void {
  const renderer = createRenderer(canvas);
  if (!renderer) {
    // No WebGL2 (or shader failed): leave the CSS gradient background visible.
    canvas.remove();
    return () => {};
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const state: FrameState = {
    time: 0,
    delta: 0,
    width: 0,
    height: 0,
    dpr: 1,
    pointer: { x: 0.5, y: 0.5 },
    scroll: 0,
  };

  let rafId = 0;
  let running = false;
  let lastNow = 0;
  let firstFrame = true;

  const drawFrame = () => {
    renderer.render(state);
    if (firstFrame) {
      firstFrame = false;
      canvas.classList.add("is-ready");
    }
  };

  const tick = (now: number) => {
    const seconds = now / 1000;
    state.delta = lastNow ? Math.min(seconds - lastNow, 0.1) : 0;
    state.time += state.delta;
    lastNow = seconds;
    drawFrame();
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

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * RESOLUTION_SCALE;
    const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (width === state.width && height === state.height) return;
    canvas.width = width;
    canvas.height = height;
    state.width = width;
    state.height = height;
    state.dpr = dpr;
    renderer.resize(width, height, dpr);
    if (!running) drawFrame(); // keep a still frame correct when paused / reduced motion
  };

  const onPointer = (e: PointerEvent) => {
    state.pointer.x = e.clientX / window.innerWidth;
    state.pointer.y = 1 - e.clientY / window.innerHeight;
  };

  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    state.scroll = max > 0 ? window.scrollY / max : 0;
    if (!running) drawFrame();
  };

  const onVisibility = () => (document.hidden ? stop() : start());

  const onMotionChange = () => {
    if (reducedMotion.matches) {
      stop();
      drawFrame();
    } else {
      start();
    }
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  reducedMotion.addEventListener("change", onMotionChange);

  resize();
  onScroll();
  if (reducedMotion.matches) {
    // A fixed time gives a nicer still image than t = 0.
    state.time = 12;
    drawFrame();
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
    renderer.dispose();
  };
}
