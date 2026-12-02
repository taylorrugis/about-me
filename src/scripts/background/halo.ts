/**
 * Halo rings — Canvas 2D port of the original jQuery "canvas_background_2" experiment
 * (HaloCircle / drawArray / drawCircle).
 *
 * The look is unchanged: dozens of concentric, broken rings rotating in opposite directions
 * around a point near the top-left of the screen. Each ring is three arcs that alternate
 * between two slightly different radii; the canvas joins the arcs with short straight
 * segments, which produces the characteristic stepped "halo" edge.
 *
 * Changes from the original:
 *   - no jQuery / Underscore; typed ES module implementing `BackgroundRenderer`
 *   - time-based rotation (frame-rate independent) instead of a per-frame increment at 30fps
 *   - fixes the angle "snap" when `progress` wrapped at 2π but was multiplied by a
 *     non-integer speed — rotation is now computed from elapsed time and is continuous
 *   - sizes scale with the viewport and render crisply on high-DPI screens
 *   - colour modes kept as named palettes, plus a new "site" palette (teal / amber)
 */
import type { BackgroundRenderer, FrameState } from "./types";

/** Random colour generators. The originals were the four `modeSwitch()` modes. */
const palettes = {
  /** Site theme: mostly teal, with occasional amber rings. */
  site: () =>
    Math.random() < 0.8
      ? rgb(20, 150 + Math.random() * 60, 140 + Math.random() * 40)
      : rgb(210 + Math.random() * 35, 130 + Math.random() * 40, 11),
  /** Original default (mode 0). */
  blue: () => rgb(20, 40, 155 + Math.random() * 100),
  /** Original mode 1. */
  brown: () => rgb(128 + Math.random() * 100 - 50, 78 + Math.random() * 50 - 25, 0),
  /** Original mode 2. */
  red: () => rgb(128 + Math.random() * 200 - 100, 0, 0),
  /** Original mode 3. */
  grey: () => rgb(200, 200, 200),
} satisfies Record<string, () => string>;

export type HaloPalette = keyof typeof palettes;

export interface HaloOptions {
  /** Number of rings (original: 60). */
  count: number;
  /** Colour palette for the rings. */
  palette: HaloPalette;
  /**
   * Background fill colour (original: black). `null` = transparent, for layering the rings
   * over another background such as the WebGL shader.
   */
  background: string | null;
  /** Centre of rotation as a fraction of the viewport (original: 10% / 10%). */
  center: { x: number; y: number };
  /** Smallest ring radius in CSS px at the reference width (original: 400). */
  minRadius: number;
  /** Largest ring radius in CSS px at the reference width (original: 800). */
  maxRadius: number;
  /** Viewport width the sizes above were designed for; everything scales from it. */
  referenceWidth: number;
  /** Multiplier on every ring's random opacity (original: 1). Lower = calmer behind text. */
  opacity: number;
  /** Base rotation speed in radians/second (original: π/5000 per frame at 30fps). */
  speed: number;
}

export const defaultHaloOptions: HaloOptions = {
  count: 60,
  palette: "site",
  background: "#0b1120",
  center: { x: 0.1, y: 0.1 },
  minRadius: 200,
  maxRadius: 1000,
  referenceWidth: 1280,
  opacity: 0.1,
  speed: (Math.PI / 5000) * 30,
};

/** One ring. Same fields as the original `HaloCircle`, with angles stored in radians. */
interface HaloRing {
  radius: number;
  /** Second radius, within ±10px of `radius`; alternate arcs use it to create the step. */
  radius2: number;
  /** Three break points around the ring: 0, somewhere in 0–180°, somewhere in 180–360°. */
  jumps: [number, number, number];
  /** 0–5× the base speed. */
  speedModifier: number;
  /** +1 = clockwise, -1 = anticlockwise. */
  direction: 1 | -1;
  color: string;
  alpha: number;
  lineWidth: number;
}

function rgb(r: number, g: number, b: number): string {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

const toRadians = (deg: number) => (deg * Math.PI) / 180;

function createRing(options: HaloOptions): HaloRing {
  const radius = options.minRadius + Math.random() * (options.maxRadius - options.minRadius);
  return {
    radius,
    radius2: Math.abs(radius + Math.random() * 20 - 10),
    jumps: [0, toRadians(Math.random() * 180), toRadians(Math.random() * 180 + 180)],
    speedModifier: Math.random() * 5,
    direction: Math.random() > 0.5 ? 1 : -1,
    color: palettes[options.palette](),
    alpha: Math.random(),
    lineWidth: Math.floor(Math.random() * 20 + 1),
  };
}

export function createHaloRenderer(
  canvas: HTMLCanvasElement,
  overrides: Partial<HaloOptions> = {},
): BackgroundRenderer | null {
  const options: HaloOptions = { ...defaultHaloOptions, ...overrides };

  // An opaque canvas is slightly faster to composite; only request alpha when transparent.
  const ctx = canvas.getContext("2d", { alpha: options.background === null });
  if (!ctx) return null;
  const rings = Array.from({ length: options.count }, () => createRing(options));

  // Device pixels per design pixel; recomputed on resize so the pattern fills any screen.
  let scale = 1;

  return {
    resolutionScale: 1,

    resize(width, _height, dpr) {
      const cssWidth = width / dpr;
      // Scale with the viewport width relative to the design width, but don't shrink
      // below 60% on phones or the rings become too thin and tightly packed.
      scale = Math.max(cssWidth / options.referenceWidth, 0.6) * dpr;
    },

    render({ time, width, height }: FrameState) {
      const cx = width * options.center.x;
      const cy = height * options.center.y;

      ctx.globalAlpha = 1;
      if (options.background === null) {
        ctx.clearRect(0, 0, width, height);
      } else {
        ctx.fillStyle = options.background;
        ctx.fillRect(0, 0, width, height);
      }

      for (const ring of rings) {
        // Continuous rotation from elapsed time — no wrap-around snap.
        const rotation =
          (time * options.speed * ring.speedModifier * ring.direction) % (Math.PI * 2);

        ctx.globalAlpha = ring.alpha * options.opacity;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.lineWidth * scale;

        ctx.beginPath();
        for (let i = 0; i < ring.jumps.length; i++) {
          const next = (i + 1) % ring.jumps.length;
          // Odd segments use `radius`, even ones `radius2` — the arcs don't line up,
          // so the path draws a short connecting line at each break (the "step").
          const r = (i % 2 ? ring.radius : ring.radius2) * scale;
          ctx.arc(cx, cy, r, ring.jumps[i] + rotation, ring.jumps[next] + rotation, false);
        }
        ctx.closePath();
        ctx.stroke();
      }
    },

    dispose() {
      rings.length = 0;
    },
  };
}
