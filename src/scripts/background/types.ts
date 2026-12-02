/**
 * Contract between the render loop (index.ts) and any background renderer.
 *
 * To build your own background (WebGL, WebGPU or Canvas 2D), write a function
 * that returns a `BackgroundRenderer` — or `null` if the browser can't run it —
 * and register it in `index.ts`.
 */

export interface FrameState {
  /** Seconds since the loop started. */
  time: number;
  /** Seconds since the previous frame. */
  delta: number;
  /** Drawing-buffer size in device pixels. */
  width: number;
  height: number;
  /** Device pixel ratio actually used (capped). */
  dpr: number;
  /** Pointer position, normalised 0..1 with origin at bottom-left (GL convention). */
  pointer: { x: number; y: number };
  /** Page scroll progress 0..1. */
  scroll: number;
}

export interface BackgroundRenderer {
  /**
   * Fraction of native resolution to render at (default 1). Soft effects like noise
   * shaders can use 0.5 to save GPU time; crisp line art should stay at 1.
   */
  resolutionScale?: number;
  /** Called whenever the canvas drawing buffer changes size. */
  resize(width: number, height: number, dpr: number): void;
  /** Draw one frame. */
  render(state: FrameState): void;
  /** Free GPU / other resources. */
  dispose(): void;
}
