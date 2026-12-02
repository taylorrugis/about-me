/**
 * Minimal WebGL2 full-screen shader renderer.
 *
 * Draws a single oversized triangle that covers the viewport and runs your
 * fragment shader on every pixel. Uniforms provided to the shader:
 *
 *   uniform float u_time;        // seconds since start
 *   uniform vec2  u_resolution;  // drawing buffer size in pixels
 *   uniform vec2  u_pointer;     // pointer 0..1, origin bottom-left (smoothed)
 *   uniform float u_scroll;      // page scroll progress 0..1
 *   uniform float u_dpr;         // device pixel ratio
 *
 * Add more uniforms by extending `uniformNames` and setting them in `render()`.
 */
import type { BackgroundRenderer, FrameState } from "./types";

const uniformNames = ["u_time", "u_resolution", "u_pointer", "u_scroll", "u_dpr"] as const;
type UniformName = (typeof uniformNames)[number];

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Unable to create shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "unknown error";
    gl.deleteShader(shader);
    throw new Error(`Shader compile error:\n${log}`);
  }
  return shader;
}

function link(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
  const program = gl.createProgram();
  const vs = compile(gl, gl.VERTEX_SHADER, vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  // Shaders can be flagged for deletion once linked.
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "unknown error";
    gl.deleteProgram(program);
    throw new Error(`Program link error:\n${log}`);
  }
  return program;
}

export function createShaderRenderer(
  canvas: HTMLCanvasElement,
  vertexSource: string,
  fragmentSource: string,
): BackgroundRenderer | null {
  const gl = canvas.getContext("webgl2", {
    // Transparent canvas so layers underneath show through wherever the shader outputs
    // alpha < 1. Colours are premultiplied (rgb already multiplied by alpha) — the shader
    // must output it that way, and keep rgb <= alpha.
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;

  let program: WebGLProgram;
  try {
    program = link(gl, vertexSource, fragmentSource);
  } catch (err) {
    console.error(err);
    return null;
  }

  // A full-screen triangle needs no vertex buffer: positions come from gl_VertexID.
  const vao = gl.createVertexArray();

  const uniforms = Object.fromEntries(
    uniformNames.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<UniformName, WebGLUniformLocation | null>;

  // Smoothed pointer so movement feels fluid.
  const pointer = { x: 0.5, y: 0.5 };

  return {
    // Soft noise doesn't need full resolution; halving it quarters the pixel count.
    resolutionScale: 0.5,

    resize(width, height) {
      gl.viewport(0, 0, width, height);
    },

    render(state: FrameState) {
      const ease = 1 - Math.pow(0.001, state.delta); // frame-rate independent smoothing
      pointer.x += (state.pointer.x - pointer.x) * ease;
      pointer.y += (state.pointer.y - pointer.y) * ease;

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform1f(uniforms.u_time, state.time);
      gl.uniform2f(uniforms.u_resolution, state.width, state.height);
      gl.uniform2f(uniforms.u_pointer, pointer.x, pointer.y);
      gl.uniform1f(uniforms.u_scroll, state.scroll);
      gl.uniform1f(uniforms.u_dpr, state.dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
