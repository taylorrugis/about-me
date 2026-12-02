#version 300 es
// ^ MUST stay the very first line of the file (nothing, not even a comment or blank line, may come
//   before it). It selects GLSL ES 3.00, the shading language of WebGL2. Without it the browser
//   assumes the older GLSL ES 1.00 (WebGL1) and keywords like `in`/`out` below would not compile.

// ---------------------------------------------------------------------------------------------
// Starter background: slow domain-warped noise in the site's slate / teal / amber palette.
// This shader runs once for EVERY pixel of the canvas, every frame, in parallel on the GPU.
// Its only job is to decide the colour of the one pixel it is currently running for.
// Replace freely — keep it dark & low-contrast so text on top stays readable.
// ---------------------------------------------------------------------------------------------

// Fragment shaders have no default float precision in GLSL ES, so we must declare one.
// `highp` = 32-bit floats, needed so time-based maths and noise don't get blocky or jittery.
precision highp float;

// ---- Inputs / outputs ------------------------------------------------------------------------

// Interpolated texture coordinate from the vertex shader (bg.vert): 0..1 across the screen.
// Not used by this shader (we use gl_FragCoord instead) but kept so the interface matches bg.vert.
in vec2 v_uv;

// The colour this pixel will be written as (red, green, blue, alpha), each channel 0.0..1.0.
// In GLSL ES 3.00 you declare your own output instead of using the old `gl_FragColor`.
out vec4 fragColor;

// ---- Uniforms: values sent from JavaScript (webgl.ts), identical for every pixel in a frame ---

// Seconds since the animation started; drives all movement.
uniform float u_time;
// Canvas drawing-buffer size in pixels (width, height); used to turn pixel positions into coords.
uniform vec2 u_resolution;
// Smoothed mouse/touch position, 0..1 on each axis, origin at the bottom-left of the screen.
uniform vec2 u_pointer;
// How far the page has been scrolled, 0.0 (top) to 1.0 (bottom).
uniform float u_scroll;
// Device pixel ratio the canvas renders at (declared for your use; this shader doesn't need it).
uniform float u_dpr;

// ---- Palette (sRGB colours converted to 0..1 by dividing each hex byte by 255) ----------------

// Page background #0b1120 -> (11, 17, 32) / 255. Not used while this shader is a transparent
// top layer (the halo layer underneath paints the background); kept for opaque experiments.
const vec3 BG = vec3(0.043, 0.067, 0.125);
// Primary accent #14b8a6 -> (20, 184, 166) / 255. Used for the main flowing "clouds".
const vec3 TEAL = vec3(0.078, 0.722, 0.651);
// Secondary accent #f59e0b -> (245, 158, 11) / 255. Used for occasional warm highlights.
const vec3 AMBER = vec3(0.961, 0.620, 0.043);

// ---- hash: turns a 2D position into a pseudo-random number in 0..1 ---------------------------
// GPUs have no random() function, so we fake one: the same input always gives the same output,
// but nearby inputs give wildly different outputs, which looks random.
float hash(vec2 p) {
  // Multiply by large, "awkward" constants and keep only the fractional part (0..1).
  // This scrambles the input so that neighbouring cells stop looking related.
  p = fract(p * vec2(123.34, 456.21));
  // dot(p, p + 45.32) mixes the x and y channels together; adding it back to p makes each
  // component depend on both coordinates, which breaks up visible diagonal patterns.
  p += dot(p, p + 45.32);
  // Multiply the two components and take the fractional part: a single float in 0..1.
  return fract(p.x * p.y);
}

// ---- noise: smooth "value noise" — random values on a grid, blended smoothly between ---------
// hash() alone is pure static. noise() makes it soft by giving every whole-number grid corner a
// random value and smoothly interpolating between the 4 corners surrounding the current point.
float noise(vec2 p) {
  // Integer part: identifies which grid cell the point is in (its bottom-left corner).
  vec2 i = floor(p);
  // Fractional part: where inside that cell the point is, 0..1 on each axis.
  vec2 f = fract(p);
  // Smoothstep curve 3f² - 2f³: eases in and out, so the blend has no visible hard creases at
  // cell edges (plain linear blending would show a grid of straight lines).
  vec2 u = f * f * (3.0 - 2.0 * f);
  // Bilinear interpolation of the 4 corner values, using the eased weights `u`:
  return mix(
    // Bottom edge: blend bottom-left corner (i) and bottom-right corner (i + 1,0) by u.x.
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    // Top edge: blend top-left corner (i + 0,1) and top-right corner (i + 1,1) by u.x.
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    // Finally blend the bottom and top results vertically by u.y.
    u.y
  );
}

// ---- fbm: "fractional Brownian motion" — several layers (octaves) of noise added together ----
// One noise layer looks like blurry blobs. Adding finer, fainter copies on top gives natural,
// detailed shapes like clouds, smoke or marble.
float fbm(vec2 p) {
  // Running total of all layers.
  float v = 0.0;
  // Amplitude (strength) of the current layer; starts at half and halves each octave.
  float a = 0.5;
  // 2x2 rotation matrix (~37°, since cos = 0.8 and sin = 0.6). Rotating each layer stops the
  // grids of all octaves lining up, which would otherwise produce visible horizontal/vertical bias.
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  // Add 5 octaves. More = more fine detail but more GPU work per pixel.
  for (int i = 0; i < 5; i++) {
    // Add this layer's noise, scaled by its amplitude.
    v += a * noise(p);
    // Prepare the next layer: rotate, double the frequency (finer detail), and offset by 17 so
    // each layer samples a different, unrelated area of the noise.
    p = rot * p * 2.0 + 17.0;
    // Halve the amplitude so finer layers contribute less (keeps the total roughly in 0..1).
    a *= 0.5;
  }
  // Total of all octaves, roughly 0..1.
  return v;
}

// ---- main: runs once per pixel and writes that pixel's final colour --------------------------
void main() {
  // gl_FragCoord.xy is this pixel's position in pixels (bottom-left = 0,0).
  // Subtracting half the resolution moves the origin to the screen centre; dividing by the
  // SHORTER side makes 1 unit the same physical length on both axes, so circles stay circular
  // on any aspect ratio. Result: roughly -0.5..0.5 on the short axis, wider on the long axis.
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
  // Convert the pointer (0..1 screen space) into the SAME centred, aspect-corrected space as uv,
  // so we can measure the distance between this pixel and the pointer correctly.
  vec2 ptr = (u_pointer - 0.5) * u_resolution / min(u_resolution.x, u_resolution.y);

  // Slow the clock down a lot: 0.04 means the pattern drifts gently instead of racing.
  float t = u_time * 0.04;
  // Noise sample position: zoom in by 1.6 (bigger number = smaller, busier shapes) and shift
  // vertically as the page scrolls, so the background appears to move with the content.
  vec2 p = uv * 1.6 + vec2(0.0, u_scroll * 0.8);

  // Domain warping (Inigo Quilez's technique): instead of sampling fbm at p directly, we first
  // use fbm to DISTORT p, then sample again. This turns blobs into swirling, flowing shapes.
  // First warp layer `q`: two independent fbm values (the second offset by 5.2,1.3 so it differs),
  // drifting in opposite directions over time (+t and -t) to create gentle churning.
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  // Second warp layer `r`: sample fbm at p pushed by 3x the first warp. The extra arbitrary
  // offsets (1.7,9.2) and (8.3,2.8) make x and y independent; different time speeds add variety.
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 1.5),
                // Same idea for the y component, with its own offset and opposite drift direction.
                fbm(p + 3.0 * q + vec2(8.3, 2.8) - t));
  // Final pattern value: fbm sampled at p distorted by the second warp. Roughly 0..1.
  float f = fbm(p + 2.5 * r);

  // ---- Transparent "mist" output -------------------------------------------------------------
  // This layer sits ON TOP of the halo rings, so instead of painting a solid background we build
  // a see-through layer: `col` is PREMULTIPLIED colour (already multiplied by its own alpha) and
  // `alpha` is how much this pixel covers what's underneath (0 = invisible, 1 = fully covers).
  // Premultiplied maths makes layering simple: putting colour C with coverage A "over" what we
  // have so far is  col = C*A + col*(1-A)  and  alpha = A + alpha*(1-A).

  // Start fully transparent: no colour, no coverage — the rings show through untouched.
  vec3 col = vec3(0.0);
  // Running coverage of this pixel (0..1).
  float alpha = 0.0;

  // Teal mist where the pattern is strong. smoothstep(0.45, 0.95, f) is 0 below 0.45, 1 above
  // 0.95 and smooth in between, so only the "peaks" appear. Capped at 55% coverage so the rings
  // are always visible through the thickest mist.
  float tealA = smoothstep(0.45, 0.95, f) * 0.55;
  // Composite teal (darkened to 55% brightness so it isn't neon) over the empty layer.
  col = TEAL * 0.55 * tealA + col * (1.0 - tealA);
  // Coverage grows by the teal's coverage.
  alpha = tealA + alpha * (1.0 - tealA);

  // Amber where the second warp vector is long (strongly distorted areas). Using a different
  // signal than `f` means amber appears in different places from teal. Capped at 28% coverage.
  float amberA = smoothstep(0.55, 1.0, length(r)) * 0.28;
  // Composite amber (half brightness) over the teal using the same "over" formula.
  col = AMBER * 0.5 * amberA + col * (1.0 - amberA);
  // Accumulate coverage.
  alpha = amberA + alpha * (1.0 - amberA);

  // Pointer glow: distance from this pixel to the pointer, fed into exp(-3.5 * d), which is 1 at
  // the pointer and falls off smoothly to ~0 further away (3.5 controls how fast it fades).
  float glow = exp(-3.5 * length(uv - ptr));
  // Add faint teal LIGHT around the pointer. Adding colour without adding coverage is additive
  // blending in premultiplied space — it brightens whatever is underneath, rings included.
  col += TEAL * glow * 0.06;

  // Vignette: 1.0 near the centre (distance < 0.2), fading to 0.0 at distance 1.4. Note the
  // arguments are reversed (edge0 > edge1), which inverts smoothstep so it decreases outward.
  float vig = smoothstep(1.4, 0.2, length(uv));
  // How much to darken this pixel: 0 in the centre, up to 45% at the edges.
  float shade = 0.45 * (1.0 - vig);
  // Composite BLACK with coverage `shade` over everything: black adds no colour (0 * shade), so
  // the colour just shrinks by (1 - shade) — and because this layer is on top, it darkens the
  // rings at the screen edges too, just like the original opaque vignette did.
  col = col * (1.0 - shade);
  // Black still covers what's underneath, so coverage grows.
  alpha = shade + alpha * (1.0 - shade);

  // Dithering: dark gradients show visible "bands" because 8-bit screens only have 256 levels per
  // channel. Adding a tiny random offset (±0.5 of one level, i.e. ±0.5/255) per pixel breaks the
  // bands up into invisible noise. Scaled by alpha so fully transparent pixels stay untouched.
  // fract(u_time) changes the pattern every frame so it doesn't look like a static texture.
  col += (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) / 255.0 * alpha;

  // Keep colours valid: no negative values (dithering can push a tiny bit below 0).
  col = max(col, 0.0);
  // Premultiplied colour must never exceed its alpha, or browsers give undefined results.
  // The additive pointer glow can, so raise coverage just enough to contain it.
  alpha = max(alpha, max(col.r, max(col.g, col.b)));

  // Write the final premultiplied colour and its coverage.
  fragColor = vec4(col, alpha);
}
